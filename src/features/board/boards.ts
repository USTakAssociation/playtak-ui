// The boards: the switch between 2D (board-2d.ts) and 3D (board-3d.ts), the settings drawer's uploads, and
// start-up. The 3D board is fetched only when used. main.ts runs installBoards(), then the start-up it returns.
import {watch}from 'vue';
import {useChatStore}from '../chat/store.ts';
import {useSettingsStore}from '../settings/store.ts';
import type {Settings}from '../settings/schema.ts';
import {drawer, type Color}from '../settings/drawer.ts';
import {piecesMap, textureKey}from '../settings/styles.ts';
import {notify}from '../../shared/notify.ts';
import type {Board3D}from './board-3d.ts';
import {boardSwitch, removeEventListeners, restoreGame}from '../game/play.ts';
import {getNotation}from '../game/notation.ts';
import {processPendingServerMoves, server}from '../game/server.ts';
import {usePanelsStore}from '../layout/panels.ts';
import {board, useBoard}from './board-api.ts';
import {board2D, install2D, start2D, whenNinjaReady}from './board-2d.ts';
import {boardMode, prefers2DBoard}from './mode.ts';

const is2D = (): boolean => boardMode.is2D;

const settings = (): Settings => useSettingsStore().values;

// ---- the 3D board: three.js and the ECS, fetched only when used ----

let three: Board3D | null = null;
let loading3D: Promise<Board3D> | null = null;
const load3D = (): Promise<Board3D> => loading3D ??= import('./board-3d.ts')
	.then((m) => three = m.install3D(useSettingsStore()))
	// a failed load (offline, or a deploy since the page opened) is tried again next time
	.catch((error: unknown) => {
		loading3D = null;
		throw error;
	});
// three.js needs WebGL2; without it (iOS 14 and older, blocklisted GPUs) the 2D board
const wants3D = () => !prefers2DBoard() && !!document.createElement('canvas').getContext('webgl2');

// the 3D board, loaded, in use and started
async function start3D(){
	loadCustomPieceStyles();
	const loaded = await load3D();
	useBoard(loaded.board);
	loaded.init3DBoard();
}

const addCustomPieceStyle = (id: string, image: string) => {
	piecesMap[id] = {id, name: id, multi_file: false, fix_position: true, custom: true, image};
};
function uploadedNames(): string[]{
	try{
		const names: unknown = JSON.parse(localStorage.customPieces || '[]');
		return Array.isArray(names) ? names.filter((name) => typeof name === 'string') : [];
	}
	catch{
		// overwritten, as an upload named customPieces once could
		return [];
	}
}

// the uploaded piece textures into the piece menus, as the 3D board starts
function loadCustomPieceStyles(){
	// an old version's uploads
	for(const id of ['piecetexture0', 'piecetexture1']){
		if(localStorage[id]){addCustomPieceStyle(id, localStorage[id]);}
	}
	const names = uploadedNames();
	// uploads kept under their bare file name before textureKey: moved, if what's there is a file's data
	for(const name of names){
		const old = localStorage.getItem(name);
		if(old?.startsWith('data:') && localStorage.getItem(textureKey(name)) === null){
			localStorage.setItem(textureKey(name), old);
			localStorage.removeItem(name);
		}
	}
	// an upload can be gone from storage but still listed
	const kept = names.filter((name) => localStorage.getItem(textureKey(name)));
	for(const name of kept){addCustomPieceStyle(name, localStorage.getItem(textureKey(name))!);}
	if(kept.length !== names.length){localStorage.setItem('customPieces', JSON.stringify(kept));}
}

function updateBoardModeButtons(){
	drawer.boardMode = is2D() ? '2d' : '3d';
}

// the 2D board in use; restore, once PTN Ninja is ready, puts the game back on it
function show2D(restore?: () => void){
	boardMode.is2D = true;
	updateBoardModeButtons();
	useBoard(board2D);
	start2D();
	if(restore){
		board2D.init();
		whenNinjaReady(restore);
	}
}

function couldNotLoad3D(error: unknown){
	console.error('The 3D board failed to load', error);
	notify('warning', 'The 3D board could not load, so the 2D board is shown. Reload the page to try 3D again.');
}

export async function setBoardMode(mode: '2d' | '3d'){
	const want2D = mode === '2d';
	// clicking the board already in use must not tear it down and rebuild it
	if(want2D === is2D()){return;}
	// the game as it stands, for the new board to show
	const ptn = getNotation();
	boardSwitch.switching = true;
	removeEventListeners();
	settings().board2D = want2D;
	boardMode.is2D = want2D;
	updateBoardModeButtons();
	// the game back on the board, and the server's moves that came during the switch
	const restore = () => {
		restoreGame(ptn);
		processPendingServerMoves();
	};
	if(want2D){
		show2D(restore);
		return;
	}
	try{
		await start3D();
	}
	catch(error){
		// back to the 2D board, the game and its waiting moves with it, so the game never stops updating
		couldNotLoad3D(error);
		settings().board2D = true;
		show2D(restore);
		return;
	}
	// now, so init3DBoard's empty board is never drawn
	restore();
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
		localStorage.setItem(textureKey(name), reader.result as string);
	});
	reader.readAsDataURL(file);
}

export function deleteCustomPiece(id: string){
	localStorage.removeItem(textureKey(id));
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
	// a failure shows when the board starts
	if(wants3D()){load3D().catch(() => {});}
	install2D();
	// the board makes room for a side panel once the DOM shows the change
	const panels = usePanelsStore();
	watch(() => [panels.notation, panels.chat, panels.settingsOpen, settings().chatWidth], () => board().resize(), {flush: 'post'});

	return async function start(){
		boardMode.is2D = !wants3D();
		useChatStore().createRoom('global-');
		useChatStore().selectRoom('global-');
		// iOS: no pinch zoom of the whole page
		if(/iphone|ipod|ipad/.test(navigator.userAgent.toLowerCase())){
			const body = document.body as HTMLElement & Record<string, unknown>;
			body.ongesturestart = body.ongesturechange = body.ongestureend = (ev: Event) => ev.preventDefault();
		}
		// the 2D board connects once PTN Ninja is ready
		if(boardMode.is2D){
			show2D();
			return;
		}
		try{
			await start3D();
		}
		catch(error){
			couldNotLoad3D(error);
			show2D();
			return;
		}
		server.connect();
		updateBoardModeButtons();
	};
}
