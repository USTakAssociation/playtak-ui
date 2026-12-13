// The 2D board: PTN Ninja in the #ninja iframe (ninja.ts sends it messages). Its replies, its settings, and the
// game code's view of it (board-api.ts). Who may move and its clock follow the game store on their own.
import {watch}from 'vue';
import {useGameStore}from '../game/store.ts';
import {useSessionStore}from '../session/store.ts';
import {useSettingsStore}from '../settings/store.ts';
import type {SettingName, Settings}from '../settings/schema.ts';
import {playMoveSound}from '../settings/page.ts';
import {ptnText}from '../create-game/form.ts';
import {STANDARD_PIECES}from '../game/tak-game.ts';
import {getNotation}from '../game/notation.ts';
import {server}from '../game/server.ts';
import {checkIfMyMove, gameOver, handleGameOverState, incrementMoveCounter, initBoard, load, notate, notatePlies, onKeyUp, RESULTS, rulesTags,
	sendMove, setShownMove}from '../game/play.ts';
import {fromPTN, parseTPS, toPTN}from '../../shared/ptn/ptn.ts';
import type {Board}from './board-api.ts';
import {boardMode}from './mode.ts';
import {appendPly, goToPly, onNinjaMessage, send2DAction, set2DBoard, set2DBoardPadding, set2DGameTime, set2DGameTimerTurn, set2DPlayer,
	set2DTimerLive, set2DUI, setDisable2DBoard}from './ninja.ts';

// PTN Ninja's fixed animation, and how early the move sound plays before it ends
const ANIMATION_MS = 300;
const SOUND_EARLY_MS = 100;

const settings = (): Settings => useSettingsStore().values;
const game = () => useGameStore();
const data = () => game().data;
const is2D = (): boolean => boardMode.is2D;

let ninjaHasLoaded = false;
// whether PTN Ninja has said READY since this page loaded
let ninjaWasReady = false;
let stopListening: (() => void) | null = null;
// what a switch to the 2D board leaves for PTN Ninja once it has loaded
let whenNinjaLoads: (() => void) | null = null;
// the settings PTN Ninja's own menu changes
const NINJA_UI: Record<string, SettingName> = {board3D: 'ninjaBoard3D', animateBoard: 'ninjaAnimations', axisLabels: 'ninjaAxisLabels',
	axisLabelsSmall: 'ninjaAxisLabelsSmall', highlightSquares: 'ninjaHighlightSquares'};

// ---- what the game store says about the board ----

// you may move on it: your move, on the latest ply, in a game still going (a scratch board is always your move)
const locked = () => !(game().myMove && data().move_shown === data().move_count && !data().is_game_end);
// 1 white, 2 black: the side you play; null on a scratch board, where you play both
const side = () => data().is_scratch ? null : data().my_color === 'white' ? 1 : 2;
const turn = () => data().move_count % 2 === 0 ? 1 : 2;

// with its animations on, the sound lands as PTN Ninja's move does
function moveSound(){
	if(settings().ninjaAnimations === true){setTimeout(playMoveSound, ANIMATION_MS - SOUND_EARLY_MS);}
	else{playMoveSound();}
}

// a game for PTN Ninja, then who may move on it and whether its clock runs
function setPTN(ptn: string){
	set2DBoard(ptn);
	set2DPlayer(side());
	setDisable2DBoard(locked());
	set2DTimerLive(game().running);
}

export const board2D: Board = {
	init(){
		const g = data(), {white, black} = game().names;
		setPTN(rulesTags(g) + (g.is_scratch ? '' : `[Player1 "${white}"][Player2 "${black}"]`));
	},
	loadPTN(parsed, text){
		// PTN Ninja calls the result itself
		notatePlies(RESULTS.includes(parsed.moves.at(-1) ?? '') ? parsed.moves.slice(0, -1) : parsed.moves);
		setPTN(text);
		send2DAction('LAST');
	},
	loadTPS(tps){
		const g = data();
		g.size = parseTPS(tps).size;
		[g.pieces, g.capstones] = STANDARD_PIECES[g.size];
		setPTN(`[Size "${g.size}"][Flats "${g.pieces}"][Caps "${g.capstones}"] [TPS "${tps}"]`);
	},
	serverMove(move, skipAnimation){
		const g = data();
		let ply: string;
		if(move.type === 'place'){
			// Double Black Stack: white's first ply is written "2a1"
			const dbs = g.opening === 'double black stack' && g.move_count === 0 ? '2' : '';
			const stone = {wall: 'S', cap: 'C', flat: ''}[move.stone];
			appendPly(`${dbs}${stone}${move.square}`);
			ply = `${dbs}${stone}${move.square.toLowerCase()}`;
		}
		else{
			ply = toPTN(`M ${move.from} ${move.to} ${move.drops.join(' ')}`);
			appendPly(ply);
		}
		notate(ply);
		incrementMoveCounter();
		if(!skipAnimation){moveSound();}
	},
	show(step){
		if(step){send2DAction(step);}
		else{goToPly(data().move_shown - 1);}
	},
	undo(keepView){
		// the ply is already off the count; delete it before stepping, or PTN Ninja may announce a game over at the end
		send2DAction('DELETE_PLY', data().move_count);
		if(keepView){goToPly(data().move_shown - 1);}
		else{send2DAction('LAST');}
	},
	// PTN Ninja's GAME_STATE has them
	flatCount: () => null,
	syncClocks(){
		const now = game().clocksNow();
		if(now){set2DGameTime({time1: now.white, time2: now.black, timerTurn: turn()});}
	},
	resize: set2DBoardPadding,
	cancelMove(){},
	whenAnimated: (done) => done(),
	removeListeners(){
		stopListening?.();
		stopListening = null;
	}
};

// ---- PTN Ninja's messages ----

function onNinja(action: string, value: any){
	// loaded once it first sends the game; nothing before that counts
	if(!ninjaHasLoaded){
		if(action !== 'GAME_STATE'){return;}
		ninjaHasLoaded = true;
		load2DSettings();
		initBoard();
		server.connect();
		whenNinjaLoads?.();
		whenNinjaLoads = null;
		if(location.search.startsWith('?load=')){
			ptnText.value = decodeURIComponent(location.search.split('?load=')[1]);
			document.title = 'Tak Review';
			useSessionStore().landing = false;
			load();
		}
	}
	const g = data();
	switch(action){
		case 'SET_UI':
			for(const [key, name] of Object.entries(NINJA_UI)){
				if(key in value){(settings() as Record<string, unknown>)[name] = value[key];}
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
			if(!g.observing && checkIfMyMove()){sendMove(fromPTN(value));}
			// Double Black Stack: white's first ply is "2a1"; PTN Ninja sends "a1" (fromPTN ignores the count)
			const ply = g.opening === 'double black stack' && g.move_count === 0 && !value.startsWith('2') ? '2' + value : value;
			notate(ply);
			incrementMoveCounter();
			moveSound();
			break;
		}
		case 'READY':
			// a second READY means PTN Ninja reloaded itself and lost its settings and game
			if(ninjaWasReady){restore2DBoard();}
			ninjaWasReady = true;
			break;
		case 'UNHANDLED_KEY':
			onKeyUp(value);
			break;
	}
}

// gives a reloaded PTN Ninja its settings and the game
function restore2DBoard(){
	if(!is2D()){return;}
	load2DSettings();
	setShownMove(data().move_count);
	setPTN(getNotation());
	send2DAction('LAST');
	board2D.syncClocks();
}

// PTN Ninja's page, fetched the first time the 2D board is used
function loadNinja(){
	const frame = document.getElementById('ninja') as HTMLIFrameElement;
	if(frame.getAttribute('src')){return;}
	// the game header (turn, names, clocks) as you chose it
	const header = settings().ninjaHeader;
	const params = `&moveNumber=false&unplayedPieces=true&disableStoneCycling=true&showBoardPrefsBtn=false&disableNavigation=true&disablePTN=true&disableText=true&flatCounts=false&turnIndicator=${header}&gameTimer=${header}&showHeader=false&showEval=false&showRoads=false&stackCounts=false&notifyGame=false`;
	// PTN Ninja's next release everywhere but the live site
	const host = location.host;
	const next = host.includes('localhost') || host.includes('127.0.0.1') || host.startsWith('192.168.') || host.includes('beta.playtak.com');
	frame.src = (next ? 'https://next.ptn.ninja/' : 'https://ptn.ninja/') + params;
}

// shows PTN Ninja, loading it the first time, and listens to it
export function start2D(){
	load2DSettings();
	loadNinja();
	set2DBoardPadding();
	stopListening?.();
	stopListening = onNinjaMessage(onNinja);
	window.addEventListener('keyup', onKeyUp, false);
}

// runs restore once PTN Ninja can take a game: a page loaded earlier needs a moment, one loading now reports in first
export function whenNinjaReady(restore: () => void){
	if(ninjaHasLoaded){setTimeout(restore, 400);}
	else{whenNinjaLoads = restore;}
}

// ---- settings ----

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

// each 2D setting's effect on PTN Ninja when it changes; the 3D board's are in board-3d.ts
const effects: Partial<Record<SettingName, (value: never, old: never) => void>> = {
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
	ninjaHeader: (v: boolean) => set2DUI({turnIndicator: v, gameTimer: v})
};

// unset settings keep PTN Ninja's defaults
function load2DSettings(){
	apply2DTheme();
	for(const name of ['ninjaBoard3D', 'ninjaOrthographic', 'ninjaPerspective', 'ninjaAnimations', 'ninjaAxisLabels', 'ninjaAxisLabelsSmall', 'ninjaHighlightSquares'] as const){
		const value = settings()[name];
		if(value !== null){(effects[name] as (v: unknown) => void)(value);}
	}
	(effects.ninjaHeader as (v: boolean) => void)(settings().ninjaHeader);
}

// the settings' effects, and PTN Ninja following the game store while it is the board in use
export function install2D(){
	for(const [name, effect] of Object.entries(effects)){
		watch(() => settings()[name as SettingName], effect as (v: unknown, o: unknown) => void, {deep: true, flush: 'sync'});
	}
	const when2D = <T>(send: (value: T) => void) => (value: T) => {
		if(is2D()){send(value);}
	};
	watch(locked, when2D(setDisable2DBoard), {flush: 'sync'});
	watch(() => game().running, when2D(set2DTimerLive), {flush: 'sync'});
	// its clock follows the turn, except while the server replays a game's history
	watch(() => data().move_count, when2D(() => {
		if(!game().loadingHistory){set2DGameTimerTurn(turn());}
	}), {flush: 'sync'});
}
