// The board globals: PTN Ninja's replies, the board settings' effects and uploads, and the switch between
// 2D and 3D. The 3D board (board-3d.ts) is fetched only when used. main.ts runs start().
import type {Pinia}from 'pinia';
import {watch}from 'vue';
import type {GameData}from '../features/game/store.ts';
import {useSettingsStore}from '../features/settings/store.ts';
import type {SettingName, Settings}from '../features/settings/schema.ts';
import {drawer, type Color}from '../features/settings/drawer.ts';
import {piecesMap}from '../features/settings/styles.ts';
import {notify}from '../shared/notify.ts';
import {fromPTN}from '../shared/ptn/ptn.ts';
import {playMoveSound}from '../features/settings/page.ts';
import type {Board3D}from './board-3d.ts';
import {boardSwitch, checkIfMyMove, clearStoredNotation, forward2DGameTime, gameOver, handleGameOverState, incrementMoveCounter, initBoard, load, loadCurrentGameState,
	notate, onKeyUp, processPendingServerMoves, PTN_NINJA_ANIMATION_DURATION, removeEventListeners, setShownMove, SOUND_OFFSET_BEFORE_ANIMATION_END, storeNotation}from '../features/game/play.ts';
import {getNotation}from '../features/game/notation.ts';
import {server}from '../features/game/server.ts';
import {commands}from '../shared/protocol/protocol.ts';
import {boardMode, prefers2DBoard}from '../features/board/mode.ts';
import {onNinjaMessage, send2DAction, set2DBoard, set2DBoardPadding, set2DPlayer, set2DUI, setDisable2DBoard}from '../features/board/ninja.ts';

// window properties the board calls
interface Legacy {
	playtakGame: {data: GameData; myMove: boolean};
	dontanimate?: boolean;
	playtakSession: {hideLanding(): void};
}
const legacy = window as unknown as Legacy;
const is2D = (): boolean => boardMode.is2D;


// returns the start-up, to run once the page has loaded
export function installBoardBridge(pinia: Pinia): () => Promise<void>{
	const store = useSettingsStore(pinia);
	const settings = (): Settings => store.values;
	const gameData = () => legacy.playtakGame.data;

	// ---- the 3D board: three.js and the ECS, fetched only when used ----

	let board3D: Board3D | null = null;
	let loading3D: Promise<Board3D> | null = null;
	const load3D = (): Promise<Board3D> => loading3D ??= import('./board-3d.ts').then((m) => board3D = m.install3D(store));
	// three.js needs WebGL2; without it (iOS 14 and older, blocklisted GPUs) the 2D board
	const wants3D = () => !prefers2DBoard() && !!document.createElement('canvas').getContext('webgl2');
	// fetched while the page starts, for a player on the 3D board
	if(wants3D()){void load3D();}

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
			settingsGlobals.load2DSettings();
			initBoard();
			server.connect();
			whenNinjaLoads?.();
			whenNinjaLoads = null;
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
				// Double Black Stack: white's first ply is "2a1"; PTN Ninja sends "a1" (fromPTN ignores the count)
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
		settingsGlobals.load2DSettings();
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
	for(const [name, effect] of Object.entries(effects)){
		watch(() => store.values[name as SettingName], effect as (v: unknown, o: unknown) => void, {deep: true, flush: 'sync'});
	}

	const addCustomPieceStyle = (id: string, image: string) => {
		piecesMap[id] = {id, name: id, multi_file: false, fix_position: true, custom: true, image};
	};
	const uploadedNames = (): string[] => JSON.parse(localStorage.customPieces || '[]');

	const settingsGlobals = {
		applyClearColor: () => board3D?.applyRenderer(),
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
		// unset settings keep PTN Ninja's defaults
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
		async setBoardMode(mode: '2d' | '3d'){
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
				(await load3D()).init3DBoard();
			}
			if(localStorage.getItem('currentGame') && want2D){
				const restore = () => {
					loadCurrentGameState();
					processPendingServerMoves();
				};
				// a PTN Ninja loaded earlier needs a moment; one loading now takes the game once it reports in
				if(ninjaHasLoaded){setTimeout(restore, 400);}
				else{whenNinjaLoads = restore;}
			}
			else{
				// now, so init3DBoard's empty board is never drawn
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
		uploadCustomPieces: (color: Color, input: HTMLInputElement) => board3D?.customPieces()?.upload(color, input),
		removeCustomPieces: (color: Color) => board3D?.customPieces()?.remove(color),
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
				board3D?.applyOverlay();
			});
			reader.readAsDataURL(file);
		},
		removeCustomOverlay(){
			localStorage.removeItem('boardOverlay');
			drawer.customOverlay = false;
			board3D?.applyOverlay();
		}
	};

	Object.assign(window, {
		// canvas: null until the 3D board starts (play.ts's removeEventListeners reads it). board-3d.ts adds
		// board and boardProbe, and its own animation, once loaded.
		animation: {whenComplete: (done: () => void) => done()}, dontanimate: false, canvas: null,
		init2DBoard, removeBoardMessageHandler, ...settingsGlobals
	});

	// ---- start-up: the chat, the connection and a board ----

	return async function start(){
		boardMode.is2D = !wants3D();
		window.chathandler.init();
		// iOS: no pinch zoom of the whole page
		if(/iphone|ipod|ipad/.test(navigator.userAgent.toLowerCase())){
			const body = document.body as HTMLElement & Record<string, unknown>;
			body.ongesturestart = body.ongesturechange = body.ongestureend = (ev: Event) => ev.preventDefault();
		}
		clearStoredNotation();
		if(boardMode.is2D){
			document.getElementById('ninja-wrapper')!.style.display = 'block';
			// connects once PTN Ninja is ready
			init2DBoard();
		}
		else{
			const three = await load3D();
			server.connect();
			settingsGlobals.loadCustomPieceStyles();
			three.init3DBoard();
		}
		settingsGlobals.updateBoardModeButtons();
		storeNotation();
	};
}
