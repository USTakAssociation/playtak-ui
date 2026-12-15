// The 3D board: three.js, the ECS world and its systems, behind board-api.ts, plus window.boardProbe in
// e2e builds. A module of its own, so a player on the 2D board never downloads it; boards.ts loads it.
import {useGameStore}from '../game/store.ts';
import {useSessionStore}from '../session/store.ts';
import {ptnText}from '../create-game/form.ts';
import {watch}from 'vue';
import * as THREE from 'three';
import {IllegalMove, TakGame, type Opening, type Stone}from '../game/tak-game.ts';
import type {useSettingsStore}from '../settings/store.ts';
import type {SettingName, Settings}from '../settings/schema.ts';
import type {Color}from '../settings/drawer.ts';
import {themeBackground}from '../settings/styles.ts';
import {notify}from '../../shared/notify.ts';
import {fromPTN, matchPTNMovement, matchPTNPlacement, parseTPS, toPTN}from '../../shared/ptn/ptn.ts';
import {closeMenu}from '../header/menu.ts';
import {playMoveSound}from '../settings/page.ts';
import {BoardWorld}from './board-world.ts';
import {AnimationSystem}from './animation-system.ts';
import {InputSystem, type Pick}from './input-system.ts';
import {layoutSystem}from './layout-system.ts';
import {DIMENSIONS, capHeight, type Dimensions}from './resources.ts';
import {parseSquare, squareName, type Square}from './components.ts';
import type {Entity}from './world.ts';
import {BoardScene, LIGHT}from './render/board-scene.ts';
import {checkIfMyMove, lastMove, gameOver, getLeftPadding, getRightPadding, incrementMoveCounter, initBoard, initCounters,
	isWhitePieceToMove, load, notate, onKeyUp, sendMove, setShownMove}from '../game/play.ts';
import {boardMode}from './mode.ts';
import type {Board}from './board-api.ts';

const is2D = (): boolean => boardMode.is2D;

const BOARD_PADDING = 10;
const DRAG = 5;
const STANDARD: Record<number, [number, number]> = {3: [10, 0], 4: [15, 0], 5: [21, 1], 6: [30, 1], 7: [40, 2], 8: [50, 2]};

export type Board3D = ReturnType<typeof install3D>;

export function install3D(store: ReturnType<typeof useSettingsStore>){
	const settings = (): Settings => store.values;
	const gameData = () => useGameStore().data;
	const dark = () => document.body.classList.contains('dark-theme');

	let scene: BoardScene | null = null;
	let world: BoardWorld | null = null;
	let animation: AnimationSystem | null = null;
	let input: InputSystem | null = null;
	let game: TakGame;
	let flats = 0, caps = 0;
	// the position after each ply, each square's pieces bottom first
	let history: string[][][] = [];
	// the square each ply ended on, for the last move's ring
	let lastMoved: Square[] = [];
	const mouse = {x: 0, y: 0, downX: 0, downY: 0};

	const dims = (size: number): Dimensions => ({
		...DIMENSIONS, size, flats, caps,
		pieceSize: settings().pieceSize, diagonalWalls: settings().diagonalWalls, mirrorBlack: !settings().autoRotate
	});

	const startGame = (start?: {position: string[]; ply: number}) => {
		const g = gameData();
		game = new TakGame({size: Number(g.size), komi: Number(g.komi) || 0, pieces: flats, capstones: caps, opening: g.opening as Opening, start});
	};

	const positionFromPieces = (): string[] => {
		const w = world!, size = w.setup.size, position: string[] = [];
		for(let file = 0; file < size; file++){
			for(let rank = 0; rank < size; rank++){
				position.push(w.stack({file, rank}).map((e) => {
					const p = w.get(e, 'piece')!;
					const l = p.cap ? 'c' : w.isWall(e) ? 'w' : 'p';
					return p.color === 'white' ? l.toUpperCase() : l;
				}).join(''));
			}
		}
		return position;
	};

	const savePosition = () => history.push(game.position().map((sq) => [...sq]));
	const nextPly = () => {
		savePosition();
		incrementMoveCounter();
	};

	// plays and notates a move the board has just shown, in server notation
	const recordMove = (move: string) => {
		try{
			game.play(move);
			notate(game.moves.at(-1)!);
		}
		catch(e){
			if(!(e instanceof IllegalMove)){throw e;}
			// the server wins a disagreement: follow its pieces
			console.error(`The rules disagree with the board about "${move}": ${e.message}`);
			startGame({position: positionFromPieces(), ply: game.ply + 1});
			notate(toPTN(move));
		}
	};

	// online the server says when a game is over
	const checkGameEnd = (): boolean => {
		const result = game.result;
		if(!result){return false;}
		gameData().result = result;
		const left = (color: Color) => game.reserves[color].flats + game.reserves[color].caps;
		if(result.includes('R')){gameOver();}
		else if(game.position().every((sq) => sq)){gameOver('All spaces covered.');}
		else{gameOver(left('white') === 0 ? 'All white pieces used.' : 'All black pieces used.');}
		return true;
	};

	const markLastMove = (sq: Square | undefined, ply: number) => {
		if(scene){scene.lastMove = sq ? {square: sq, white: ply % 2 === 0} : null;}
	};

	const onBoard = ({file, rank}: Square) => file >= 0 && file < world!.setup.size && rank >= 0 && rank < world!.setup.size;

	// a new world for the game in gameData, and the scene built around it
	const newWorld = () => {
		const g = gameData();
		world = new BoardWorld({size: Number(g.size), flats, caps, opening: g.opening as Opening}, dims(Number(g.size)));
		animation = new AnimationSystem(world);
		animation.enabled = settings().animations;
		animation.speed = settings().animationSpeed;
		input = new InputSystem(world, animation, {
			game: () => game,
			canMove: () => checkIfMyMove() && !gameData().is_game_end,
			play(move, end){
				markLastMove(end, gameData().move_count);
				lastMoved.push(end);
				sendMove(move);
				recordMove(move);
				if(gameData().is_scratch){checkGameEnd();}
				nextPly();
			},
			sound: () => playMoveSound(),
			redraw: () => board.showmove(gameData().move_shown, true)
		});
		scene!.build(world);
	};

	const showPosition = (position: string[]) => {
		input!.clear();
		animation!.stop();
		world!.show(position);
	};

	const board = {
		get game(){return game;},
		create(size: number, pieces?: number, capstones?: number){
			[flats, caps] = STANDARD[size] ?? STANDARD[8];
			if(pieces !== undefined && pieces >= 10){flats = pieces;}
			if(capstones !== undefined && capstones >= 0){caps = capstones;}
			history = [];
		},
		initEmpty(){
			history.push(Array.from({length: Number(gameData().size) ** 2}, () => []));
			startGame();
			newWorld();
		},
		// forget the last game
		clear(){
			lastMoved = [];
			animation?.forget();
		},
		serverPmove(name: string, stone: Stone, skipAnimation: boolean){
			const g = gameData();
			const oldpos = g.move_shown !== g.move_count ? g.move_shown : -1;
			lastMove();
			const sq = parseSquare(name);
			const moved = world!.place(sq, isWhitePieceToMove(), stone, g.move_count);
			if(!moved.length){
				console.warn('something is wrong');
				return;
			}
			if(skipAnimation || oldpos !== -1){
				// still a sound when viewing an earlier position, not when loading history
				if(oldpos !== -1 && !skipAnimation){playMoveSound();}
			}
			else{
				animation!.add(moved, 'jump', 300);
				animation!.play(() => playMoveSound());
			}
			markLastMove(sq, g.move_count);
			lastMoved.push(sq);
			recordMove(`P ${name}${stone === 'cap' ? ' C' : stone === 'wall' ? ' W' : ''}`);
			nextPly();
			if(oldpos !== -1){board.showmove(oldpos, true);}
		},
		serverMmove(fromName: string, toName: string, nums: number[], skipAnimation: boolean){
			const g = gameData();
			const oldpos = g.move_shown !== g.move_count ? g.move_shown : -1;
			lastMove();
			const from = parseSquare(fromName), to = parseSquare(toName);
			const moved = world!.move(from, to, nums);
			const df = Math.sign(to.file - from.file), dr = Math.sign(to.rank - from.rank);
			const end = {file: from.file + nums.length * df, rank: from.rank + nums.length * dr};
			markLastMove(end, g.move_count);
			lastMoved.push(end);
			if(skipAnimation || oldpos !== -1){
				if(oldpos !== -1 && !skipAnimation){playMoveSound();}
			}
			else{
				animation!.add(moved, 'jump', 300);
				animation!.play(() => playMoveSound());
			}
			recordMove(`M ${fromName} ${toName} ${nums.join(' ')}`);
			nextPly();
			if(oldpos !== -1){board.showmove(oldpos, true);}
		},
		// flats on top for white and black, after a ply or the latest
		flatscore(ply?: number): [number, number]{
			const position = history[ply !== undefined && ply >= 0 ? ply : history.length - 1];
			if(!position){return [0, 0];}
			let white = 0, black = 0;
			for(const sq of position){
				white += Number(sq.at(-1) === 'P');
				black += Number(sq.at(-1) === 'p');
			}
			return [white, black];
		},
		showmove(no: number, override?: boolean){
			const g = gameData();
			if(g.move_count <= g.move_start || no > g.move_count || no < g.move_start || (g.move_shown === no && !override)){return;}
			setShownMove(no);
			const position = history[no - g.move_start].map((sq) => sq.join(''));
			// Already shown with nothing lifted: end any animation, so a burst of server moves plays only the last.
			const shown = positionFromPieces().every((sq, i) => sq === position[i]) && input!.selected === null && !world!.hand().length;
			if(shown){animation!.stop();}
			else{showPosition(position);}
			if(input){input.hover = null;}
			const at = no - g.move_start;
			markLastMove(at > 0 && lastMoved.length >= at ? lastMoved[at - 1] : undefined, no - 1);
		},
		undo(){
			const g = gameData();
			markLastMove(undefined, 0);
			showPosition(history[g.move_count - g.move_start].map((sq) => sq.join('')));
			history.pop();
			try{
				game.undo();
			}
			catch(e){
				if(!(e instanceof IllegalMove)){throw e;}
				// rebuilt from the pieces after a disagreement, so no history
				startGame({position: positionFromPieces(), ply: g.move_count});
			}
			lastMoved.pop();
			markLastMove(lastMoved.at(-1), g.move_count - 1);
		},
		cancelMove(){
			input?.cancel();
		},
		loadptn(parsed: {tags: Record<string, string>; moves: string[]}){
			const size = parseInt(parsed.tags.Size, 10);
			if(!(size >= 3 && size <= 8)){
				notify('warning', 'invalid PTN: invalid size');
				return;
			}
			board.clear();
			board.create(size, Number(parsed.tags.Flats), Number(parsed.tags.Caps));
			board.initEmpty();
			const g = gameData(), w = world!;
			for(let ply = 0; ply < parsed.moves.length; ply++){
				const move = parsed.moves[ply];
				const dbs = g.opening === 'double black stack' && g.move_count === 0 ? /^2([a-h])([1-8])$/.exec(move) : null;
				const placement = matchPTNPlacement(move), movement = matchPTNMovement(move);
				if(dbs || placement || movement){
					// the rules have the last word: stop at the first move they refuse
					try{
						game.play(fromPTN(move));
					}
					catch(e){
						if(!(e instanceof IllegalMove)){throw e;}
						notify('warning', `PTN stops at move ${ply + 1} (${move}): ${e.message}`);
						break;
					}
				}
				// Double Black Stack: white's opening ply "2a1" is two black flats
				const placed = dbs ?? placement;
				if(placed){
					const sq = {file: placed.at(-2)!.charCodeAt(0) - 97, rank: parseInt(placed.at(-1)!) - 1};
					if(!onBoard(sq)){
						console.warn('unparseable: ' + move);
						continue;
					}
					const stone = dbs ? 'flat' : placed[1] === 'C' ? 'cap' : placed[1] === 'S' ? 'wall' : 'flat';
					if(!w.place(sq, dbs ? false : isWhitePieceToMove(), stone, g.move_count).length){
						console.warn('bad PTN: too many pieces');
						return;
					}
					lastMoved.push(sq);
				}
				else if(movement){
					const [, count, f, r, dir, dropText] = movement;
					const drops = dropText ? dropText.split('').map(Number) : [count ? Number(count) : 1];
					const df = dir === '<' ? -1 : dir === '>' ? 1 : 0, dr = dir === '-' ? -1 : dir === '+' ? 1 : 0;
					const from = {file: f.charCodeAt(0) - 97, rank: parseInt(r) - 1};
					const to = {file: from.file + drops.length * df, rank: from.rank + drops.length * dr};
					// the drops run in a straight line, so the ends bound the rest
					if(!onBoard(from) || !onBoard(to)){
						console.warn('unparseable: ' + move);
						continue;
					}
					w.move(from, to, drops);
					lastMoved.push(to);
				}
				else{
					console.warn('unparseable: ' + move);
					continue;
				}
				notate(move);
				nextPly();
			}
			markLastMove(lastMoved.at(-1), g.move_count - 1);
			// an empty Result is a game still in progress
			if(parsed.tags.Result){
				g.result = parsed.tags.Result;
				gameOver();
			}
			else{g.result = '';}
		},
		// lenient: a short row is empty to its end; the TPS tag, player and move are optional
		loadtps(tps: string){
			const parsed = parseTPS(tps);
			const g = gameData();
			g.size = parsed.size;
			board.clear();
			board.create(parsed.size);
			history = [];
			startGame();
			newWorld();
			const w = world!;
			for(let rank = 0; rank < parsed.grid.length; rank++){
				for(let file = 0; file < parsed.grid[rank].length; file++){
					const cell = parsed.grid[rank][file];
					if(cell.toLowerCase() === 'x'){continue;}
					const match = /^([12]+)([SC]?)$/.exec(cell);
					const owners = match ? [...match[1]] : [];
					for(let k = 0; k < owners.length; k++){
						const top = k === owners.length - 1;
						const e = w.fromReserve(owners[k] === '1', top && match![2] === 'C');
						if(e === null){
							notify('danger', `Invalid TPS - too many pieces for player ${k} at row ${rank}, "${file}"`);
							return;
						}
						w.setWall(e, top && match![2] === 'S');
						w.push({file, rank}, e);
					}
				}
			}
			layoutSystem(w);
			startGame({position: positionFromPieces(), ply: 0});
			savePosition();

			const player = parsed.player || 1;
			if(player !== 1 && player !== 2){
				notify('warning', 'Invalid TPS - player turn must be 1 or 2 - not ' + parsed.player);
				return;
			}
			const moveNumber = parsed.linenum || 1;
			if(moveNumber < 1){
				notify('warning', 'Invalid TPS - move number must be positive integer');
				return;
			}
			// move 1 with white to play is ply 0
			const assumed = (moveNumber - 1) * 2 + (player === 2 ? 1 : 0);
			const count = (white: boolean) => history.at(-1)!.flat().filter((l) => (l === l.toUpperCase()) === white).length;
			const whites = count(true), blacks = count(false);
			let info = '', play: string;
			if(whites === 0 && blacks === 0){
				initCounters(0);
				g.my_color = 'white';
				play = 'White should start the game by placing a black piece.';
			}
			else if(whites === 1 && blacks === 0){
				notify('danger', 'Invalid TPS - player 1 must place a black piece first.');
				board.clear();
				board.initEmpty();
				return;
			}
			else if(blacks === 1 && whites === 0){
				initCounters(1);
				g.my_color = 'black';
				if(player === 1){info = 'TPS has wrong player turn.';}
				play = "It is black's turn to place the first white piece";
			}
			else{
				// at least twice as many plies as one player has pieces
				const least = Math.max(whites, blacks) * 2 + (player === 2 ? 1 : 0);
				if(assumed < least){info = 'Initializing move number to correpond with the number of pieces on the board.';}
				initCounters(Math.max(assumed, least));
				g.my_color = g.move_count % 2 === 0 ? 'white' : 'black';
				play = `It is ${g.my_color}'s turn to play.`;
			}
			// the rules carry on from this position
			startGame({position: positionFromPieces(), ply: g.move_count});
			const left = (color: Color) => game.reserves[color].flats + game.reserves[color].caps;
			if(left('white') <= 0 && left('black') <= 0){
				notify('danger', 'TPS nonsense - all pieces used up by both players');
				g.is_game_end = true;
				return;
			}
			// a road, a full board, or a player out of pieces
			if(checkGameEnd()){return;}
			notate('load');
			board.showmove(g.move_shown);
			notify('info', info + ' ' + play);
		}
	};

	function whenAnimated(callback: () => void){
		if(animation && settings().animations){animation.whenIdle(callback);}
		else{callback();}
	}

	// ---- the page's events ----

	const pick = (): Pick => scene ? scene.pick(mouse.x, mouse.y, settings().clickThrough) : null;
	const track = (e: MouseEvent) => {
		const canvas = scene!.canvas;
		mouse.x = e.clientX - canvas.offsetLeft;
		mouse.y = e.clientY - canvas.offsetTop;
	};
	const hover = () => {
		input!.mouseMove(pick());
		scene!.hover = input!.hover ? {square: input!.hover, white: gameData().move_count % 2 === 0} : null;
	};

	function onDocumentMouseMove(e: MouseEvent){
		track(e);
		hover();
	}
	function onDocumentMouseDown(e: MouseEvent){
		track(e);
		mouse.downX = e.clientX;
		mouse.downY = e.clientY;
		if(e.button === 2){input!.rightDown(pick());}
		else if(e.button === 0){
			if(gameData().move_count !== gameData().move_shown){return;}
			input!.leftDown(pick());
		}
		hover();
	}
	function onDocumentMouseUp(e: MouseEvent){
		if(e.button === 2){
			e.preventDefault();
			input!.rightUp();
		}
		else if(e.button === 0){
			const wasClick = Math.hypot(e.clientX - mouse.downX, e.clientY - mouse.downY) < DRAG;
			input!.leftUp(wasClick ? pick() : null, wasClick);
		}
	}
	function onWindowResize(){
		if(!scene){return;}
		scene.resize();
		void closeMenu();
		setTimeout(generateCamera, 100);
	}
	const noMenu = (e: Event) => e.preventDefault();
	// before the other board starts
	function removeListeners(){
		const canvas = scene?.canvas;
		if(canvas){
			canvas.removeEventListener('mousedown', onDocumentMouseDown, false);
			canvas.removeEventListener('mouseup', onDocumentMouseUp, false);
			canvas.removeEventListener('mousemove', onDocumentMouseMove, false);
		}
		window.removeEventListener('resize', onWindowResize, false);
	}

	function generateCamera(){
		if(scene && world && !is2D()){scene.frame();}
	}

	// once a frame, as long as the 3D board is shown
	function loop(now: number){
		if(is2D() || !scene){return;}
		animation!.update(now);
		scene.renderSystem();
		scene.draw(now);
		requestAnimationFrame(loop);
	}

	const page = {
		settings,
		cuts(){
			const header = document.querySelector('header')!;
			const hs = getComputedStyle(header);
			// the header's height inside its padding and border
			const top = header.getBoundingClientRect().height - parseFloat(hs.paddingTop) - parseFloat(hs.paddingBottom) - parseFloat(hs.borderTopWidth) - parseFloat(hs.borderBottomWidth);
			return {top: top + BOARD_PADDING, left: getLeftPadding(), right: getRightPadding(), bottom: BOARD_PADDING};
		},
		blackSide: () => !gameData().is_scratch && gameData().my_color === 'black',
		get mobile(): boolean{return boardMode.mobile;},
		dark
	};

	function init3DBoard(){
		const canvas = document.getElementById('gamecanvas') as HTMLCanvasElement;
		scene ??= new BoardScene(canvas, page);
		scene.resize();
		window.addEventListener('resize', onWindowResize, false);
		window.addEventListener('keyup', onKeyUp, false);
		canvas.addEventListener('mousedown', onDocumentMouseDown, false);
		canvas.addEventListener('mouseup', onDocumentMouseUp, false);
		canvas.addEventListener('mousemove', onDocumentMouseMove, false);
		canvas.addEventListener('contextmenu', noMenu, false);
		initBoard();
		scene.applyRenderer();
		scene.applySquares();
		scene.applyPieceStyles();
		void scene.customPieces.load();
		requestAnimationFrame(loop);
		if(location.search.startsWith('?load=')){
			ptnText.value = decodeURIComponent(location.search.split('?load=')[1]);
			document.title = 'Tak Review';
			useSessionStore().landing = false;
			load();
		}
	}

	const relayout = () => {
		if(!world){return;}
		Object.assign(world.dims, dims(world.setup.size));
		layoutSystem(world);
	};

	// each 3D setting's effect on the board when it changes
	const effects: Partial<Record<SettingName, (value: never, old: never) => void>> = {
		theme: () => scene?.applyRenderer(),
		clearColor: () => scene?.applyRenderer(),
		toneMapping: () => scene?.applyRenderer(),
		shadowMapSize: () => scene?.applyRenderer(),
		animations(v: boolean){if(animation){animation.enabled = v;}},
		animationSpeed(v: number){if(animation){animation.speed = v;}},
		shadows: () => scene?.applyLighting(),
		lightFollowsCamera: () => scene?.applyLighting(),
		lighting: () => scene?.applyLighting(),
		diagonalWalls: relayout,
		pieceSize(){
			relayout();
			if(!scene || !world){return;}
			scene.customPieces.refit();
			scene.renderSystem(true);
			scene.frame();
		},
		showTable: () => scene?.applyTable(),
		showLastMove: () => scene?.changed(),
		pieceStyleWhite: () => scene?.applyPieceStyles(),
		pieceStyleBlack: () => scene?.applyPieceStyles(),
		customPieceWhite: () => scene?.applyPieceStyles(),
		customPieceBlack: () => scene?.applyPieceStyles(),
		boardStyleWhite: () => scene?.applySquares(),
		boardStyleBlack: () => scene?.applySquares(),
		borderColor: () => scene?.materials.updateBorder(),
		letterColor: () => scene?.materials.updateLetter(),
		hideBorderText: () => scene?.applyLetters(),
		overlay(){if(world){scene?.applyOverlay();}},
		autoRotate(){
			relayout();
			scene?.faceSide();
		},
		aniso(){
			if(!scene){return;}
			scene.materials.anisotropy = Math.min([1, 4, 8, 16][settings().aniso], Math.min(scene.renderer.capabilities.getMaxAnisotropy() || 1, 16));
			scene.applySquares();
			scene.applyPieceStyles();
		},
		renderScale: onWindowResize,
		perspective: generateCamera,
		fixedCamera: generateCamera
	};
	for(const [name, effect] of Object.entries(effects)){
		watch(() => store.values[name as SettingName], effect as (v: unknown, o: unknown) => void, {deep: true, flush: 'sync'});
	}

	// ---- the tests' view of the board (tests/e2e) ----

	const named = (sq: Square | undefined) => sq ? squareName(sq) : null;
	const probePiece = (e: Entity) => {
		const w = world!, p = w.get(e, 'piece')!;
		return {mesh: scene!.mesh(e), white: p.color === 'white', cap: p.cap, wall: w.isWall(e),
			square: named(w.get(e, 'on') ?? w.get(e, 'hand')), shadow: scene!.contactShadow(e), model: scene!.model(e)};
	};
	const boardProbe = {
		get three(){
			const s = scene!;
			return {THREE, scene: s.scene, camera: s.camera, renderer: s.renderer, controls: s.controls, canvas: s.canvas, sun: s.shadowLight,
				fill: s.hemisphereLight, top: s.pointLight, table: s.table, overlay: s.overlay, boardShadow: s.boardShadow};
		},
		get sizes(){
			return {square: DIMENSIONS.square, border: DIMENSIONS.border, tableHeight: 50, boardShadowMargin: 20, capHeight: capHeight(world!.dims)};
		},
		get loop(){return loop;},
		toScreen(point: THREE.Vector3){
			const p = point.clone().project(scene!.camera), r = scene!.canvas.getBoundingClientRect();
			return {x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height};
		},
		square(name: string){
			return scene!.squares.find((s) => squareName(s.userData as Square) === name);
		},
		piece: probePiece,
		pieces: () => world!.pieces().map(probePiece),
		stack: (name: string) => world!.stack({file: name.charCodeAt(0) - 97, rank: Number(name.slice(1)) - 1}).map(probePiece),
		nextFromReserve(white: boolean, cap = false){
			const e = world!.fromReserve(white, cap);
			return e === null ? null : probePiece(e);
		},
		selected: () => input!.selected === null ? null : probePiece(input!.selected),
		lifted: () => world!.hand().length,
		pick(){
			const p = pick();
			return p && 'square' in p ? {square: squareName(p.square)} : p ? {piece: probePiece(p.piece)} : null;
		},
		positions: () => history,
		get game(){return game;},
		look(){
			const s = settings(), m = scene!.materials;
			return {border: '#' + m.border.color.getHexString(), letter: '#' + m.letter.color.getHexString(),
				whitePieces: m.pieceStyle('white'), blackPieces: m.pieceStyle('black'), pieceSize: s.pieceSize,
				background: parseInt((s.clearColor ?? themeBackground(dark())).replace('#', '0x'))};
		},
		lighting(){
			const l = settings().lighting;
			return {brightness: l.brightness / 100, shadow: l.shadow / 100, angle: l.angle, direction: l.direction, point: l.point,
				height: l.height, followsCamera: settings().lightFollowsCamera, fillBase: LIGHT.hemisphere};
		},
		updateShadows(){
			scene!.placeShadowLight();
			scene!.updateContactShadows();
		},
		whenIdle: () => new Promise<void>((done) => whenAnimated(done))
	};

	// e2e builds only (tests/e2e/page-hooks.ts has the rest)
	if(import.meta.env.MODE === 'e2e'){Object.assign(window, {boardProbe});}

	// the game code's view of this board (board-api.ts)
	const view: Board = {
		init(){
			const g = gameData();
			board.clear();
			board.create(g.size, g.pieces, g.capstones);
			board.initEmpty();
		},
		loadPTN: (parsed) => board.loadptn(parsed),
		loadTPS: (tps) => board.loadtps(tps),
		serverMove(move, skipAnimation){
			if(move.type === 'place'){board.serverPmove(move.square, move.stone, skipAnimation);}
			else{board.serverMmove(move.from, move.to, move.drops, skipAnimation);}
		},
		show: () => board.showmove(gameData().move_shown, true),
		undo(keepView){
			board.undo();
			if(keepView){board.showmove(gameData().move_shown, true);}
		},
		flatCount: () => board.flatscore(),
		// the game panel shows the clocks
		syncClocks(){},
		resize: generateCamera,
		cancelMove: () => board.cancelMove(),
		whenAnimated,
		removeListeners
	};

	// what boards.ts reaches: the board, start-up, the background, the uploads
	return {
		board: view,
		init3DBoard,
		applyRenderer: () => scene?.applyRenderer(),
		customPieces: () => scene?.customPieces,
		applyOverlay(){if(world){scene?.applyOverlay();}}
	};
}
