// The 3D board as the old scripts call it: the board, animation and boardProbe globals, and the board
// settings' effects and uploads, all on the ECS board (src/features/board). They replace the old board.js,
// settings.js and custom-pieces.js.
// The game (src/features/game) calls board.*; main.ts starts it; the settings drawer's actions land here.
// It also answers the 2D board, PTN Ninja, which replaces the old 2d-board.js. The game itself is src/features/game/play.ts.
import type {Pinia}from 'pinia';
import {watch}from 'vue';
import * as THREE from 'three';
import {IllegalMove, TakGame, type Opening}from '../features/game/tak-game.ts';
import type {GameData}from '../features/game/store.ts';
import {useSettingsStore}from '../features/settings/store.ts';
import type {SettingName, Settings}from '../features/settings/schema.ts';
import {drawer, type Color}from '../features/settings/drawer.ts';
import {piecesMap, themeBackground}from '../features/settings/styles.ts';
import {notify}from '../shared/notify.ts';
import {fromPTN, matchPTNMovement, matchPTNPlacement, parseTPS, toPTN}from '../shared/ptn/ptn.ts';
import {closeMenu}from '../features/header/menu.ts';
import {playMoveSound}from '../features/settings/page.ts';
import {BoardWorld}from '../features/board/board-world.ts';
import {AnimationSystem}from '../features/board/animation-system.ts';
import {InputSystem, type Pick}from '../features/board/input-system.ts';
import {layoutSystem}from '../features/board/layout-system.ts';
import {DIMENSIONS, capHeight, type Dimensions}from '../features/board/resources.ts';
import {squareName, type Square}from '../features/board/components.ts';
import type {Entity}from '../features/board/world.ts';
import {BoardScene, LIGHT}from '../features/board/render/board-scene.ts';
import {boardSwitch, checkIfMyMove, clearStoredNotation, lastMove, forward2DGameTime, gameOver, getLeftPadding, getRightPadding, handleGameOverState, incrementMoveCounter, initBoard, initCounters,
	isWhitePieceToMove, load, loadCurrentGameState, notate, onKeyUp, processPendingServerMoves, PTN_NINJA_ANIMATION_DURATION, removeEventListeners, sendMove, setShownMove,
	SOUND_OFFSET_BEFORE_ANIMATION_END, storeNotation}from '../features/game/play.ts';
import {getNotation}from '../features/game/notation.ts';
import {server}from '../features/game/server.ts';
import {commands}from '../shared/protocol/protocol.ts';
import {boardMode, prefers2DBoard}from '../features/board/mode.ts';
import {onNinjaMessage, send2DAction, set2DBoard, set2DBoardPadding, set2DPlayer, set2DUI, setDisable2DBoard}from '../features/board/ninja.ts';

// what the old scripts define that the board calls: function declarations in classic scripts are window properties
interface Legacy {
	playtakGame: {data: GameData; myMove: boolean};
	dontanimate?: boolean;
	playtakSession: {hideLanding(): void};
}
const legacy = window as unknown as Legacy;
const is2D = (): boolean => boardMode.is2D;

const BOARD_PADDING = 10;
const DRAG = 5;
const STANDARD: Record<number, [number, number]> = {3: [10, 0], 4: [15, 0], 5: [21, 1], 6: [30, 1], 7: [40, 2], 8: [50, 2]};

// returns the start-up, to run once the page has loaded
export function installBoardBridge(pinia: Pinia): () => void{
	const store = useSettingsStore(pinia);
	const settings = (): Settings => store.values;
	const gameData = () => legacy.playtakGame.data;
	const dark = () => document.body.classList.contains('dark-theme');

	let scene: BoardScene | null = null;
	let world: BoardWorld | null = null;
	let animation: AnimationSystem | null = null;
	let input: InputSystem | null = null;
	let game: TakGame;
	let flats = 0, caps = 0;
	// the position after each ply, as TakGame.position() writes it, each square a list of pieces bottom first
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

	// plays a move the board has just shown, in the server's notation, and writes it down
	const recordMove = (move: string) => {
		try{
			game.play(move);
			notate(game.moves.at(-1)!);
		}
		catch(e){
			if(!(e instanceof IllegalMove)){throw e;}
			// the server has the last word: follow the pieces rather than lock the player out
			console.error(`The rules disagree with the board about "${move}": ${e.message}`);
			startGame({position: positionFromPieces(), ply: game.ply + 1});
			notate(toPTN(move));
		}
		storeNotation();
	};

	// the practice board ends its own games; online the server says when a game is over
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

	const square = (fileChar: string, rank: number): Square => ({file: fileChar.toUpperCase().charCodeAt(0) - 65, rank: rank - 1});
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
		serverPmove(file: string, rank: number, capOrWall?: 'C' | 'W', skipAnimation?: boolean){
			const g = gameData();
			const oldpos = g.move_shown !== g.move_count ? g.move_shown : -1;
			lastMove();
			const sq = square(file, rank);
			const moved = world!.place(sq, isWhitePieceToMove(), capOrWall === 'C' ? 'cap' : capOrWall === 'W' ? 'wall' : 'flat', g.move_count);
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
			recordMove(`P ${file}${rank}${capOrWall ? ' ' + capOrWall : ''}`);
			nextPly();
			if(oldpos !== -1){board.showmove(oldpos, true);}
		},
		serverMmove(f1: string, r1: number, f2: string, r2: number, nums: number[], skipAnimation?: boolean){
			const g = gameData();
			const oldpos = g.move_shown !== g.move_count ? g.move_shown : -1;
			lastMove();
			const from = square(f1, r1), to = square(f2, r2);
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
			recordMove(`M ${f1}${r1} ${f2}${r2} ${nums.join(' ')}`);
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
			// Already showing it, with nothing picked up: keep the pieces where they are, but end any move still
			// animating, as board.js did by rebuilding them. A burst of server moves then plays only the last.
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
				// the game was picked up from the pieces after a disagreement, and has no further history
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
		// Any valid TPS, with some liberties: a row cut short is empty to its end, the TPS tag name and the player and move are optional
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
				// at least one of each on the board: at least twice as many plies as one player has pieces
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

	const animationGlobal = {
		whenComplete(callback: () => void){
			if(animation && settings().animations){animation.whenIdle(callback);}
			else{callback();}
		}
	};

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

	function generateCamera(){
		if(scene && world && !is2D()){scene.frame();}
	}

	// once a frame, as long as the 3D board is shown
	function loop(now: number){
		if(is2D() || !scene){return;}
		if(!legacy.dontanimate){
			animation!.update(now);
			scene.renderSystem();
			scene.draw(now);
		}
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
		Object.assign(window, {canvas});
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
			(document.getElementById('loadptntext') as HTMLTextAreaElement).value = decodeURIComponent(location.search.split('?load=')[1]);
			document.title = 'Tak Review';
			legacy.playtakSession.hideLanding();
			load();
		}
	}

	// ---- the 2D board: what PTN Ninja tells the page (src/features/board/ninja.ts) ----

	let ninjaHasLoaded = false;
	// whether PTN Ninja has said READY since this page loaded
	let ninjaWasReady = false;
	let stopListening: (() => void) | null = null;
	// the settings PTN Ninja's own menu changes
	const NINJA_UI: Record<string, SettingName> = {board3D: 'ninjaBoard3D', animateBoard: 'ninjaAnimations', axisLabels: 'ninjaAxisLabels',
		axisLabelsSmall: 'ninjaAxisLabelsSmall', highlightSquares: 'ninjaHighlightSquares'};

	function onNinja(action: string, value: any){
		// loaded once it first sends the game; nothing before that counts
		if(!ninjaHasLoaded){
			if(action !== 'GAME_STATE'){return;}
			ninjaHasLoaded = true;
			settingsGlobals.load2DSettings();
			initBoard();
			server.connect();
			if(location.search.startsWith('?load=')){
				(document.getElementById('loadptntext') as HTMLTextAreaElement).value = decodeURIComponent(location.search.split('?load=')[1]);
				document.title = 'Tak Review';
				legacy.playtakSession.hideLanding();
				load();
			}
		}
		const g = gameData();
		switch(action){
			case 'SET_UI':
				for(const [key, name] of Object.entries(NINJA_UI)){
					if(key in value){(store.values as Record<string, unknown>)[name] = value[key];}
				}
				break;
			case 'GAME_STATE':
				if(!g.is_game_end && value.isGameEnd === true){
					if(value.flatsWithoutKomi){g.flatCount = value.flatsWithoutKomi;}
					if(value.result?.text){g.result = value.result.text;}
					else if(g.is_scratch){g.result = 'Game Over';}
					if(!g.is_scratch){handleGameOverState();}
					gameOver();
				}
				break;
			case 'INSERT_PLY': {
				if(!g.is_scratch && !g.observing && checkIfMyMove()){
					server.send(commands.move(g.id, fromPTN(value)));
					setDisable2DBoard(true);
				}
				// Double Black Stack: white's first ply is "2a1", but PTN Ninja sends "a1". The server's move
				// above is the same either way: fromPTN ignores a placement's count.
				const ply = g.opening === 'double black stack' && g.move_count === 0 && !value.startsWith('2') ? '2' + value : value;
				notate(ply);
				incrementMoveCounter();
				storeNotation();
				// with its animations on, the sound lands as PTN Ninja's move does
				if(settings().ninjaAnimations === true){setTimeout(playMoveSound, PTN_NINJA_ANIMATION_DURATION - SOUND_OFFSET_BEFORE_ANIMATION_END);}
				else{playMoveSound();}
				break;
			}
			case 'DELETE_PLY':
				// only from a PTN Ninja that still echoes the page's commands; undoMove does this itself now
				if(!g.observing && checkIfMyMove()){setDisable2DBoard(false);}
				break;
			case 'READY':
				// PTN Ninja says READY each time it loads: the first is this page's own load, another means it
				// reloaded itself, as after one of its releases, and lost its settings and game
				if(ninjaWasReady){restore2DBoard();}
				ninjaWasReady = true;
				break;
			case 'UNHANDLED_KEY':
				onKeyUp(value);
				break;
		}
	}

	// a PTN Ninja that has just reloaded gets its settings, the game as it stands, and whose move it is
	function restore2DBoard(){
		if(!is2D()){return;}
		const g = gameData();
		settingsGlobals.load2DSettings();
		set2DBoard(getNotation());
		send2DAction('LAST');
		setShownMove(g.move_count);
		if(!g.is_scratch && !g.observing){set2DPlayer(g.my_color === 'white' ? 1 : 2);}
		setDisable2DBoard(!(g.is_scratch || checkIfMyMove()));
		forward2DGameTime();
	}

	function init2DBoard(){
		set2DBoardPadding();
		stopListening?.();
		stopListening = onNinjaMessage(onNinja);
		window.addEventListener('keyup', onKeyUp, false);
	}

	function removeBoardMessageHandler(){
		stopListening?.();
		stopListening = null;
	}

	// ---- settings ----

	const relayout = () => {
		if(!world){return;}
		Object.assign(world.dims, dims(world.setup.size));
		layoutSystem(world);
	};

	const apply2DTheme = () => {
		const custom = settings().ninjaCustomTheme;
		if(custom){
			try{
				set2DUI({theme: JSON.parse(custom)});
				return;
			}
			catch{
				// a theme that no longer reads falls back to the chosen one
			}
		}
		set2DUI({theme: settings().ninjaTheme});
	};

	// each setting's effect on the board in use when it changes
	const effects: Partial<Record<SettingName, (value: never, old: never) => void>> = {
		theme: () => scene?.applyRenderer(),
		clearColor: () => scene?.applyRenderer(),
		toneMapping: () => scene?.applyRenderer(),
		shadowMapSize: () => scene?.applyRenderer(),
		ninjaTheme: apply2DTheme,
		ninjaCustomTheme: apply2DTheme,
		ninjaBoard3D: (v: boolean) => set2DUI({board3D: v}),
		ninjaOrthographic: (v: boolean) => set2DUI({orthographic: v}),
		ninjaPerspective: (v: number) => set2DUI({perspective: v}),
		ninjaAnimations: (v: boolean) => set2DUI({animateBoard: v}),
		ninjaAxisLabels: (v: boolean) => set2DUI({axisLabels: v}),
		ninjaAxisLabelsSmall: (v: boolean) => set2DUI({axisLabelsSmall: v}),
		ninjaHighlightSquares: (v: boolean) => set2DUI({highlightSquares: v}),
		// the game header covers both the turn strip and the clocks inside it
		ninjaHeader: (v: boolean) => set2DUI({turnIndicator: v, gameTimer: v}),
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

	const addCustomPieceStyle = (id: string, image: string) => {
		piecesMap[id] = {id, name: id, multi_file: false, fix_position: true, custom: true, image};
	};
	const uploadedNames = (): string[] => JSON.parse(localStorage.customPieces || '[]');

	const settingsGlobals = {
		applyClearColor: () => scene?.applyRenderer(),
		// the uploaded piece textures into the piece menus, as the 3D board starts
		loadCustomPieceStyles(){
			// an old version's uploads
			for(const id of ['piecetexture0', 'piecetexture1']){
				if(localStorage[id]){addCustomPieceStyle(id, localStorage[id]);}
			}
			const names = uploadedNames();
			// an upload can be gone from storage but still listed
			const kept = names.filter((name) => localStorage[name]);
			for(const name of kept){addCustomPieceStyle(name, localStorage[name]);}
			if(kept.length !== names.length){localStorage.setItem('customPieces', JSON.stringify(kept));}
		},
		// the board reads its settings as it goes; nothing to load ahead
		load3DSettings(){},
		// every 2D setting to PTN Ninja; one never chosen leaves PTN Ninja's own default
		load2DSettings(){
			apply2DTheme();
			for(const name of ['ninjaBoard3D', 'ninjaOrthographic', 'ninjaPerspective', 'ninjaAnimations', 'ninjaAxisLabels', 'ninjaAxisLabelsSmall', 'ninjaHighlightSquares'] as const){
				const value = settings()[name];
				if(value !== null){(effects[name] as (v: unknown) => void)(value);}
			}
			(effects.ninjaHeader as (v: boolean) => void)(settings().ninjaHeader);
		},
		updateBoardModeButtons(){
			drawer.boardMode = is2D() ? '2d' : '3d';
		},
		setBoardMode(mode: '2d' | '3d'){
			const want2D = mode === '2d';
			// clicking the board already in use must not tear it down and rebuild it
			if(want2D === is2D()){return;}
			boardSwitch.switching = true;
			removeBoardMessageHandler();
			removeEventListeners();
			store.values.board2D = want2D;
			boardMode.is2D = want2D;
			settingsGlobals.updateBoardModeButtons();
			document.getElementById('gamecanvas')!.style.display = want2D ? 'none' : 'block';
			document.getElementById('ninja-wrapper')!.style.display = want2D ? 'block' : 'none';
			const g = gameData();
			if(want2D){
				settingsGlobals.load2DSettings();
				init2DBoard();
				set2DBoard(`[Size "${g.size}"][Komi "${g.komi}"][Flats "${g.pieces}"][Caps "${g.capstones}"]`);
			}
			else{
				settingsGlobals.loadCustomPieceStyles();
				init3DBoard();
			}
			if(localStorage.getItem('currentGame') && want2D){
				// the PTN Ninja iframe needs a moment to load before it takes the game
				setTimeout(() => {
					loadCurrentGameState();
					processPendingServerMoves();
				}, 400);
			}
			else{
				// straight away, so the empty board init3DBoard built is replaced before it is ever drawn
				if(localStorage.getItem('currentGame')){loadCurrentGameState();}
				processPendingServerMoves();
			}
		},
		// a piece texture, offered in both colors' piece menus under its file name
		uploadPieceTexture(input: HTMLInputElement){
			const file = input.files?.[0];
			if(!file){return;}
			if(/\s/.test(file.name)){
				notify('danger', 'File name cannot contain spaces, please rename the file and try again');
				return;
			}
			// a file that is not an image never loads as a texture, which stops every piece texture from updating
			if(!file.type.startsWith('image/')){
				notify('danger', `${file.name} is not an image; 3D models (.glb) go in Custom 3D Pieces`);
				input.value = '';
				return;
			}
			const reader = new FileReader();
			reader.addEventListener('load', () => {
				const name = file.name.replace(/\.[^/.]+$/, '');
				const names = uploadedNames();
				if(names.includes(name)){
					notify('warning', 'File has already been uploaded, please delete it from the list first');
					return;
				}
				addCustomPieceStyle(name, reader.result as string);
				localStorage.setItem('customPieces', JSON.stringify([...names, name]));
				localStorage.setItem(name, reader.result as string);
			});
			reader.readAsDataURL(file);
		},
		deleteCustomPiece(id: string){
			localStorage.removeItem(id);
			delete piecesMap[id];
			for(const color of ['White', 'Black'] as const){
				if(store.values[`customPiece${color}`] === id){
					store.values[`customPiece${color}`] = null;
					store.values[`pieceStyle${color}`] = null;
				}
			}
			localStorage.setItem('customPieces', JSON.stringify(uploadedNames().filter((name) => name !== id)));
		},
		uploadCustomPieces: (color: Color, input: HTMLInputElement) => scene?.customPieces.upload(color, input),
		removeCustomPieces: (color: Color) => scene?.customPieces.remove(color),
		uploadOverlay(input: HTMLInputElement){
			const file = input.files?.[0];
			if(!file){return;}
			if(file.size > 2097152){
				notify('danger', 'File is too big! Must be less than 2MB');
				input.value = '';
				return;
			}
			const reader = new FileReader();
			reader.addEventListener('load', () => {
				localStorage.boardOverlay = reader.result || 0;
				drawer.customOverlay = true;
				if(world){scene?.applyOverlay();}
			});
			reader.readAsDataURL(file);
		},
		removeCustomOverlay(){
			localStorage.removeItem('boardOverlay');
			drawer.customOverlay = false;
			if(world){scene?.applyOverlay();}
		}
	};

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
		whenIdle: () => new Promise<void>((done) => animationGlobal.whenComplete(done))
	};

	Object.assign(window, {
		// canvas: null until the 3D board starts; removeEventListeners (src/features/game/play.ts) reads it from a 2D start
		board, animation: animationGlobal, boardProbe, dontanimate: false, canvas: null, generateCamera, init3DBoard,
		onWindowResize, onDocumentMouseDown, onDocumentMouseUp, onDocumentMouseMove, init2DBoard, removeBoardMessageHandler, ...settingsGlobals
	});

	// ---- start-up: the chat, the connection and a board ----

	return function start(){
		boardMode.is2D = prefers2DBoard();
		window.chathandler.init();
		// the 2D board connects once PTN Ninja is ready
		if(!boardMode.is2D){server.connect();}
		// iOS: no pinch zoom of the whole page
		if(/iphone|ipod|ipad/.test(navigator.userAgent.toLowerCase())){
			const body = document.body as HTMLElement & Record<string, unknown>;
			body.ongesturestart = body.ongesturechange = body.ongestureend = (ev: Event) => ev.preventDefault();
		}
		clearStoredNotation();
		settingsGlobals.applyClearColor();
		// the game header (turn, names, clocks) as you chose it
		const header = settings().ninjaHeader;
		const params = `&moveNumber=false&unplayedPieces=true&disableStoneCycling=true&showBoardPrefsBtn=false&disableNavigation=true&disablePTN=true&disableText=true&flatCounts=false&turnIndicator=${header}&gameTimer=${header}&showHeader=false&showEval=false&showRoads=false&stackCounts=false&notifyGame=false`;
		// PTN Ninja's next release everywhere but the live site
		const host = location.host;
		const next = host.includes('localhost') || host.includes('127.0.0.1') || host.startsWith('192.168.') || host.includes('beta.playtak.com');
		(document.getElementById('ninja') as HTMLIFrameElement).src = (next ? 'https://next.ptn.ninja/' : 'https://ptn.ninja/') + params;
		// three.js needs WebGL2; without it (iOS 14 and older, blocklisted GPUs) the 2D board
		if(boardMode.is2D || !document.createElement('canvas').getContext('webgl2')){
			document.getElementById('ninja-wrapper')!.style.display = 'block';
			boardMode.is2D = true;
			init2DBoard();
		}
		else{
			settingsGlobals.loadCustomPieceStyles();
			init3DBoard();
		}
		settingsGlobals.updateBoardModeButtons();
		storeNotation();
	};
}
