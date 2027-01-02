// The ECS board's core: the world, where pieces are laid out (checked against board.js's own formulas),
// clicks turned into moves, and animation frames.
import {describe, it, expect, vi}from 'vitest';
import {Vector3}from 'three';
import {TakGame}from '../../src/features/game/tak-game.ts';
import {World}from '../../src/features/board/world.ts';
import {DIMENSIONS, type Dimensions, type Setup}from '../../src/features/board/resources.ts';
import {parseSquare}from '../../src/features/board/components.ts';
import {BoardWorld}from '../../src/features/board/board-world.ts';
import {layoutSystem}from '../../src/features/board/layout-system.ts';
import {AnimationSystem}from '../../src/features/board/animation-system.ts';
import {InputSystem, type Host}from '../../src/features/board/input-system.ts';

const setup5: Setup = {size: 5, flats: 21, caps: 1, opening: 'swap'};
const dims = (s: Setup, more: Partial<Dimensions> = {}): Dimensions => ({...DIMENSIONS, size: s.size, flats: s.flats, caps: s.caps, diagonalWalls: true, mirrorBlack: false, ...more});
const round = (v: {x: number; y: number; z: number}) => [v.x, v.y, v.z].map((n) => Math.round(n * 100) / 100 + 0);

function board(s = setup5, more: Partial<Dimensions> = {}){
	const model = new BoardWorld(s, dims(s, more));
	const at = (e: number) => round(model.get(e, 'target')!.position);
	const find = (color: 'white' | 'black', cap: boolean, num: number) => model.pieces().find((e) => {
		const p = model.get(e, 'piece')!;
		return p.color === color && p.cap === cap && p.num === num;
	})!;
	return {model, at, find};
}

describe('world', () => {
	it('stores components and finds entities that have them all', () => {
		const w = new World<{a: number; b: string}>();
		const one = w.spawn({a: 1}), two = w.spawn({a: 2, b: 'x'});
		expect(w.query('a')).toEqual([one, two]);
		expect(w.query('a', 'b')).toEqual([two]);
		w.remove(two, 'b');
		expect(w.has(two, 'b')).toBe(false);
		w.despawn(one);
		expect(w.query('a')).toEqual([two]);
		expect(w.get(two, 'a')).toBe(2);
	});
});

describe('layout, as board.js placed things on a 5x5 board', () => {
	it('stones on a square, by kind and level', () => {
		const {model, at, find} = board();
		const a1 = parseSquare('a1');
		const flat = find('white', false, 0), wall = find('black', false, 0), cap = find('white', true, 0);
		model.push(a1, flat);
		model.setWall(wall, true);
		model.push(a1, wall);
		layoutSystem(model);
		// x, z: the square's centre; y: sq_height + level * piece_height, or half the piece above the board
		expect(at(flat)).toEqual([-180, 15, 180]);
		expect(at(wall)).toEqual([-180, 7.5 + 30 + 15, 180]);
		model.setWall(wall, false);
		model.push(a1, cap);
		layoutSystem(model);
		// a cap at piece size 60 is 66 tall
		expect(at(cap)).toEqual([-180, 7.5 + 33 + 30, 180]);
	});

	it('the reserves: columns of ten beside the board, caps at the far end, the first stones swapped', () => {
		const {at, find} = board();
		// 4 columns (3 of flats, 1 cap) spaced a piece apart: endx + gap + piece_size/2, endz - piece_size/2
		expect(at(find('white', false, 0))).toEqual([335, 0, 225]);
		expect(at(find('white', false, 13))).toEqual([335, 45, 105]);
		expect(at(find('black', false, 13))).toEqual([-335, 45, -105]);
		// the 21st flat of each colour waits on the other side, where its column is
		expect(at(find('white', false, 20))).toEqual([-335, 0, 15]);
		expect(at(find('black', false, 20))).toEqual([335, 0, -15]);
		// caps: radius 24, endx + radius + gap
		expect(at(find('white', true, 0))).toEqual([329, 25.5, -231]);
		expect(at(find('black', true, 0))).toEqual([-329, 25.5, 231]);
	});

	it('black\'s reserves mirror white\'s for a board that does not turn', () => {
		const {at, find} = board(setup5, {mirrorBlack: true});
		expect(at(find('black', false, 0))).toEqual([-335, 0, 225]);
		expect(at(find('black', true, 0))).toEqual([-329, 25.5, -231]);
	});

	it('columns close up when they would outgrow the board', () => {
		// 8x8 with bigger pieces: 7 columns of 70 along 780 leave (780 - 490) / 6 between them
		const s: Setup = {size: 8, flats: 50, caps: 2, opening: 'swap'};
		const {at, find} = board(s, {pieceSize: 70});
		expect(at(find('white', false, 10))).toEqual([475, 0, round({x: 0, y: 0, z: 390 - 35 - ((780 - 490) / 6 + 70)})[2]]);
	});

	it('walls stand up, black ones turned a quarter, on the diagonal unless that is off', () => {
		const {model, find} = board();
		const w = find('white', false, 0);
		model.setWall(w, true);
		layoutSystem(model);
		// a flat's up now lies along the board, on the diagonal
		const up = () => round(new Vector3(0, 1, 0).applyQuaternion(model.get(w, 'target')!.quaternion));
		const s = Math.SQRT1_2;
		expect(up()).toEqual(round({x: s, y: 0, z: -s}));
		model.dims.diagonalWalls = false;
		layoutSystem(model);
		expect(up()).toEqual([0, 0, -1]);
		const b = find('black', false, 0);
		model.setWall(b, true);
		layoutSystem(model);
		// turned a quarter about the vertical first
		expect(round(new Vector3(1, 0, 0).applyQuaternion(model.get(b, 'target')!.quaternion))).toEqual([0, 0, -1]);
	});

	it('Double Black Stack stages a second black flat on top of the first', () => {
		const {at, find} = board({...setup5, opening: 'double black stack'});
		expect(at(find('black', false, 20))).toEqual([335, 0, -15]);
		expect(at(find('black', false, 19))).toEqual([335, 15, -15]);
		// white's first stone waits on black's side as usual: it sits at the bottom of its column
		expect(at(find('white', false, 20))).toEqual([-335, 0, 15]);
	});
});

describe('the board world', () => {
	it('hands out the highest numbered reserve stone first', () => {
		const {model, find} = board();
		expect(model.fromReserve(true, false)).toBe(find('white', false, 20));
		model.push(parseSquare('a1'), find('white', false, 20));
		expect(model.fromReserve(true, false)).toBe(find('white', false, 19));
	});

	it('shows a position, walls stood up, and puts everything back first', () => {
		const {model} = board();
		model.show(['P', '', '', '', '', '', 'pW', '', '', '', '', '', 'C', '', '', '', '', '', '', '', '', '', '', '', 'p']);
		const letters = (name: string) => model.stack(parseSquare(name)).map((e) => {
			const p = model.get(e, 'piece')!;
			const l = p.cap ? 'c' : model.isWall(e) ? 'w' : 'p';
			return p.color === 'white' ? l.toUpperCase() : l;
		}).join('');
		expect([letters('a1'), letters('b2'), letters('c3'), letters('e5')]).toEqual(['P', 'pW', 'C', 'p']);
		model.show(Array(25).fill(''));
		expect(model.pieces().every((e) => model.inReserve(e) && !model.isWall(e))).toBe(true);
	});

	it('a capstone moved onto a wall flattens it', () => {
		const {model} = board();
		model.show(['C', 'w', ...Array(23).fill('')]);
		const moved = model.move(parseSquare('a1'), parseSquare('a2'), [1]);
		expect(moved).toHaveLength(2);
		expect(model.stack(parseSquare('a2')).map((e) => model.isWall(e))).toEqual([false, false]);
	});
});

describe('animation', () => {
	it('slides a piece to its target, then calls back', () => {
		const {model, find} = board();
		const anim = new AnimationSystem(model);
		anim.update(0);
		const e = find('white', false, 20);
		model.push(parseSquare('c3'), e);
		layoutSystem(model);
		anim.add([e], 'move', 100);
		const done = vi.fn(), idle = vi.fn();
		anim.play(done);
		anim.whenIdle(idle);
		anim.update(1000);
		const y0 = model.get(e, 'pose')!.position.y;
		anim.update(1050);
		const mid = model.get(e, 'pose')!.position;
		expect(mid.x).toBeCloseTo(-335 / 2);
		expect(y0).toBe(0);
		// the sound comes SOUND_LEAD before the end
		expect(done).toHaveBeenCalled();
		expect(idle).not.toHaveBeenCalled();
		anim.update(1100);
		anim.update(1116);
		expect(round(model.get(e, 'pose')!.position)).toEqual([0, 15, 0]);
		// written in place each frame, never a new object: phones stutter collecting them
		expect(model.get(e, 'pose')!.position).toBe(mid);
		expect(idle).toHaveBeenCalledOnce();
	});

	it('hops, longer for a longer way', () => {
		const {model, find} = board();
		const anim = new AnimationSystem(model);
		anim.update(0);
		const e = find('white', false, 20);
		model.push(parseSquare('c3'), e);
		layoutSystem(model);
		anim.add([e], 'jump', 300);
		anim.update(0);
		// from (-335, 0, 15) to (0, 15, 0): max(300, 300 * distance * 0.003) ms, rising 40 + a third of the way across
		const duration = 300 * Math.hypot(335, 15, 15) * 0.003;
		anim.update(duration / 2);
		expect(model.get(e, 'pose')!.position.y).toBeCloseTo(7.5 + 40 + Math.hypot(335, 15) * 0.33);
	});

	it('off, or stopped, puts everything at its target at once', () => {
		const {model, find} = board();
		const anim = new AnimationSystem(model);
		anim.enabled = false;
		const e = find('white', false, 20);
		model.push(parseSquare('c3'), e);
		layoutSystem(model);
		anim.add([e], 'jump', 300);
		const done = vi.fn();
		anim.play(done);
		expect(done).toHaveBeenCalled();
		expect(round(model.get(e, 'pose')!.position)).toEqual([0, 15, 0]);
	});
});

describe('clicks into moves', () => {
	function play(s = setup5, moves: string[] = [], start?: {position: string[]; ply: number}){
		const b = board(s);
		const game = new TakGame({size: s.size, pieces: s.flats, capstones: s.caps, opening: s.opening, start});
		for(const m of moves){game.play(m);}
		b.model.show(game.position());
		const played: string[] = [];
		const host: Host = {game: () => game, canMove: () => !game.result, play: (m) => {played.push(m); game.play(m);}, sound: () => {}, redraw: () => b.model.show(game.position())};
		const anim = new AnimationSystem(b.model);
		anim.enabled = false;
		const mb = new InputSystem(b.model, anim, host);
		const click = (name: string) => {
			mb.leftDown({square: parseSquare(name)});
			mb.leftUp({square: parseSquare(name)}, true);
		};
		return {...b, game, played, mb, click};
	}

	it('a click on a square places a stone once the mouse comes up, not on a drag', () => {
		const {mb, played, click} = play();
		mb.leftDown({square: parseSquare('c3')});
		mb.leftUp(null, false);
		expect(played).toEqual([]);
		click('c3');
		// white's first stone is black's
		expect(played).toEqual(['P C3']);
	});

	it('a reserve stone clicked twice stands up, and is placed as a wall', () => {
		const {mb, model, played, click, find} = play(setup5, ['P A1', 'P E5']);
		const flat = find('white', false, 0);
		mb.leftDown({piece: flat});
		mb.leftUp({piece: flat}, true);
		const lifted = mb.selected!;
		expect(model.has(lifted, 'lifted')).toBe(true);
		mb.leftDown({piece: lifted});
		mb.leftUp({piece: lifted}, true);
		expect(model.isWall(lifted)).toBe(true);
		click('c3');
		expect(played).toEqual(['P C3 W']);
	});

	it('a stack is lifted and dropped a piece at a time, into one move', () => {
		const {model, played, click} = play(setup5, ['P A1', 'P E5', 'P C3', 'P C2', 'M C3 C2 1', 'P B2']);
		// c2 holds black under white: lift both and put both down on c1
		click('c2');
		expect(model.hand()).toHaveLength(2);
		click('c1');
		click('c1');
		expect(played).toEqual(['M C2 C1 2']);
		expect(model.stack(parseSquare('c1'))).toHaveLength(2);
	});

	it('a move spread over two squares', () => {
		const {played, click} = play(setup5, ['P A1', 'P E5', 'P C3', 'P C4', 'M C3 C4 1', 'P B2']);
		click('c4');
		click('c3');
		click('c2');
		expect(played).toEqual(['M C4 C2 1 1']);
	});

	it('a click beside the board puts a lifted stack back as it was', () => {
		const {mb, model, played, click} = play(setup5, ['P A1', 'P E5', 'P C3', 'P C4', 'M C3 C4 1', 'P B2']);
		const before = model.stack(parseSquare('c4'));
		click('c4');
		click('c3');
		mb.leftDown(null);
		mb.leftUp(null, true);
		expect(played).toEqual([]);
		expect(model.stack(parseSquare('c4'))).toEqual(before);
		expect(model.hand()).toEqual([]);
	});

	it('a stack spread unevenly and then put back keeps its order', () => {
		// c3 (square 12) holds four stones, white on top
		const position = Array.from({length: 25}, (_, i) => i === 12 ? 'pPpP' : '');
		const {mb, model, played, click} = play(setup5, [], {position, ply: 4});
		const before = model.stack(parseSquare('c3'));
		click('c3');
		// two down on c2, one on c1, one still carried
		click('c2');
		click('c2');
		click('c1');
		mb.leftDown(null);
		mb.leftUp(null, true);
		expect(played).toEqual([]);
		expect(model.stack(parseSquare('c3'))).toEqual(before);
		expect([model.stack(parseSquare('c2')), model.stack(parseSquare('c1')), model.hand()]).toEqual([[], [], []]);
	});

	it('Double Black Stack: white\'s first stone takes the second black flat with it', () => {
		const {model, played, click} = play({...setup5, opening: 'double black stack'});
		click('a1');
		expect(played).toEqual(['P A1']);
		expect(model.stack(parseSquare('a1'))).toHaveLength(2);
	});

	it('hovering lights only squares a click would act on', () => {
		const {mb} = play(setup5, ['P A1', 'P E5']);
		mb.mouseMove({square: parseSquare('a1')});
		// white to move: a1 holds black's stone, so a click there does nothing
		expect(mb.hover).toBe(null);
		mb.mouseMove({square: parseSquare('c3')});
		expect(mb.hover).toEqual(parseSquare('c3'));
	});
});
