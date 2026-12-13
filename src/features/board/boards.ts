// The boards: PTN Ninja's replies, the board settings' effects and uploads, and the switch between
// 2D and 3D, with the settings drawer's actions. The 3D board (board-3d.ts) is fetched only when used.
// main.ts runs installBoards(), then the start-up it returns.
import {useGameStore}from '../game/store.ts';
import {useChatStore}from '../chat/store.ts';
import {useSessionStore}from '../session/store.ts';
import {ptnText}from '../create-game/form.ts';
import {watch}from 'vue';
import {useSettingsStore}from '../settings/store.ts';
import type {SettingName, Settings}from '../settings/schema.ts';
import {drawer, type Color}from '../settings/drawer.ts';
import {piecesMap}from '../settings/styles.ts';
import {notify}from '../../shared/notify.ts';
import {fromPTN}from '../../shared/ptn/ptn.ts';
import {playMoveSound}from '../settings/page.ts';
import type {Board3D}from './board-3d.ts';
import {boardSwitch, checkIfMyMove, forward2DGameTime, gameOver, handleGameOverState, incrementMoveCounter, initBoard, load, restoreGame,
	notate, onKeyUp, PTN_NINJA_ANIMATION_DURATION, removeEventListeners, rulesTags, setShownMove, SOUND_OFFSET_BEFORE_ANIMATION_END, adjustBoardWidth}from '../game/play.ts';
import {getNotation}from '../game/notation.ts';
import {processPendingServerMoves, server}from '../game/server.ts';
import {usePanelsStore}from '../layout/panels.ts';
import {commands}from '../../shared/protocol/protocol.ts';
import {boardMode, prefers2DBoard}from './mode.ts';
import {onNinjaMessage, send2DAction, set2DBoard, set2DBoardPadding, set2DPlayer, set2DUI, setDisable2DBoard}from './ninja.ts';

const is2D = (): boolean => boardMode.is2D;

const settings = (): Settings => useSettingsStore().values;
const gameData = () => useGameStore().data;

// ---- the 3D board: three.js and the ECS, fetched only when used ----

let three: Board3D | null = null;
let loading3D: Promise<Board3D> | null = null;
const load3D = (): Promise<Board3D> => loading3D ??= import('./board-3d.ts').then((m) => three = m.install3D(useSettingsStore()));
// three.js needs WebGL2; without it (iOS 14 and older, blocklisted GPUs) the 2D board
const wants3D = () => !prefers2DBoard() && !!document.createElement('canvas').getContext('webgl2');

// ---- the 2D board: PTN Ninja's messages ----

let ninjaHasLoaded = false;
// whether PTN Ninja has said READY since this page loaded
let ninjaWasReady = false;
let stopListening: (() => void) | null = null;
// what a switch to the 2D board leaves for PTN Ninja once it has loaded
let whenNinjaLoads: (() => void) | null = null;
// the settings PTN Ninja's own menu changes
const NINJA_UI: Record<string, SettingName> = {board3D: 'ninjaBoard3D', animateBoard: 'ninjaAnimations', axisLabels: 'ninjaAxisLabels',
	axisLabelsSmall: 'ninjaAxisLabelsSmall', highlightSquares: 'ninjaHighlightSquares'};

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
	const g = gameData();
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
			if(!g.is_scratch && !g.observing && checkIfMyMove()){
				server.send(commands.move(g.id, fromPTN(value)));
				setDisable2DBoard(true);
			}
			// Double Black Stack: white's first ply is "2a1"; PTN Ninja sends "a1" (fromPTN ignores the count)
			const ply = g.opening === 'double black stack' && g.move_count === 0 && !value.startsWith('2') ? '2' + value : value;
			notate(ply);
			incrementMoveCounter();
			// with its animations on, the sound lands as PTN Ninja's move does
			if(settings().ninjaAnimations === true){setTimeout(playMoveSound, PTN_NINJA_ANIMATION_DURATION - SOUND_OFFSET_BEFORE_ANIMATION_END);}
			else{playMoveSound();}
			break;
		}
		case 'DELETE_PLY':
			// only from older PTN Ninjas that echo our commands
			if(!g.observing && checkIfMyMove()){setDisable2DBoard(false);}
			break;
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

// gives a reloaded PTN Ninja its settings, the game and whose move it is
function restore2DBoard(){
	if(!is2D()){return;}
	const g = gameData();
	load2DSettings();
	set2DBoard(getNotation());
	send2DAction('LAST');
	setShownMove(g.move_count);
	if(!g.is_scratch && !g.observing){set2DPlayer(g.my_color === 'white' ? 1 : 2);}
	setDisable2DBoard(!(g.is_scratch || checkIfMyMove()));
	forward2DGameTime();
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

function init2DBoard(){
	loadNinja();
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

const addCustomPieceStyle = (id: string, image: string) => {
	piecesMap[id] = {id, name: id, multi_file: false, fix_position: true, custom: true, image};
};
const uploadedNames = (): string[] => JSON.parse(localStorage.customPieces || '[]');

// the uploaded piece textures into the piece menus, as the 3D board starts
function loadCustomPieceStyles(){
	// an old version's uploads
	for(const id of ['piecetexture0', 'piecetexture1']){
		if(localStorage[id]){addCustomPieceStyle(id, localStorage[id]);}
	}
	const names = uploadedNames();
	// an upload can be gone from storage but still listed
	const kept = names.filter((name) => localStorage[name]);
	for(const name of kept){addCustomPieceStyle(name, localStorage[name]);}
	if(kept.length !== names.length){localStorage.setItem('customPieces', JSON.stringify(kept));}
}

// unset settings keep PTN Ninja's defaults
function load2DSettings(){
	apply2DTheme();
	for(const name of ['ninjaBoard3D', 'ninjaOrthographic', 'ninjaPerspective', 'ninjaAnimations', 'ninjaAxisLabels', 'ninjaAxisLabelsSmall', 'ninjaHighlightSquares'] as const){
		const value = settings()[name];
		if(value !== null){(effects[name] as (v: unknown) => void)(value);}
	}
	(effects.ninjaHeader as (v: boolean) => void)(settings().ninjaHeader);
}

function updateBoardModeButtons(){
	drawer.boardMode = is2D() ? '2d' : '3d';
}

export async function setBoardMode(mode: '2d' | '3d'){
	const want2D = mode === '2d';
	// clicking the board already in use must not tear it down and rebuild it
	if(want2D === is2D()){return;}
	// the game as it stands, for the new board to show
	const ptn = getNotation();
	boardSwitch.switching = true;
	removeBoardMessageHandler();
	removeEventListeners();
	settings().board2D = want2D;
	boardMode.is2D = want2D;
	updateBoardModeButtons();
	const g = gameData();
	if(want2D){
		load2DSettings();
		init2DBoard();
		set2DBoard(rulesTags(g));
	}
	else{
		loadCustomPieceStyles();
		(await load3D()).init3DBoard();
	}
	const restore = () => {
		restoreGame(ptn);
		processPendingServerMoves();
	};
	// a PTN Ninja loaded earlier needs a moment; one loading now takes the game once it reports in
	if(want2D){
		if(ninjaHasLoaded){setTimeout(restore, 400);}
		else{whenNinjaLoads = restore;}
	}
	// now, so init3DBoard's empty board is never drawn
	else{restore();}
}

// a piece texture, offered in both colors' piece menus under its file name
export function uploadPieceTexture(input: HTMLInputElement){
	const file = input.files?.[0];
	if(!file){return;}
	if(/\s/.test(file.name)){
		notify('danger', 'File name cannot contain spaces, please rename the file and try again');
		return;
	}
	// a non-image never loads, which stalls every piece texture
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
}

export function deleteCustomPiece(id: string){
	localStorage.removeItem(id);
	delete piecesMap[id];
	for(const color of ['White', 'Black'] as const){
		if(settings()[`customPiece${color}`] === id){
			settings()[`customPiece${color}`] = null;
			settings()[`pieceStyle${color}`] = null;
		}
	}
	localStorage.setItem('customPieces', JSON.stringify(uploadedNames().filter((name) => name !== id)));
}

export const uploadCustomPieces = (color: Color, input: HTMLInputElement) => three?.customPieces()?.upload(color, input);

export const removeCustomPieces = (color: Color) => three?.customPieces()?.remove(color);

export function uploadOverlay(input: HTMLInputElement){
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
		three?.applyOverlay();
	});
	reader.readAsDataURL(file);
}

export function removeCustomOverlay(){
	localStorage.removeItem('boardOverlay');
	drawer.customOverlay = false;
	three?.applyOverlay();
}

// ---- start-up: the chat, the connection and a board ----

// returns the start-up, to run once the page has loaded
export function installBoards(): () => Promise<void>{
	// fetched while the page starts, for a player on the 3D board
	if(wants3D()){void load3D();}
	for(const [name, effect] of Object.entries(effects)){
		watch(() => settings()[name as SettingName], effect as (v: unknown, o: unknown) => void, {deep: true, flush: 'sync'});
	}
	// the board makes room for a side panel once the DOM shows the change
	const panels = usePanelsStore();
	watch(() => [panels.notation, panels.chat, panels.settingsOpen, settings().chatWidth], () => adjustBoardWidth(), {flush: 'post'});

	return async function start(){
		boardMode.is2D = !wants3D();
		useChatStore().createRoom('global-');
		useChatStore().selectRoom('global-');
		// iOS: no pinch zoom of the whole page
		if(/iphone|ipod|ipad/.test(navigator.userAgent.toLowerCase())){
			const body = document.body as HTMLElement & Record<string, unknown>;
			body.ongesturestart = body.ongesturechange = body.ongestureend = (ev: Event) => ev.preventDefault();
		}
		if(boardMode.is2D){
			// connects once PTN Ninja is ready
			init2DBoard();
		}
		else{
			const board = await load3D();
			server.connect();
			loadCustomPieceStyles();
			board.init3DBoard();
		}
		updateBoardModeButtons();
	};
}
