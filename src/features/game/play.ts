// Playing a game on the page: starting a board, loading a PTN or TPS, the move counter and the move list,
// stepping through the moves, undo, and the game's end. Either board: the 3D one (src/legacy/board-bridge.ts)
// or PTN Ninja (./../board/ninja.ts). It replaces the old game-interface.js.
import {useGameStore}from './store.ts';
import {useSettingsStore}from '../settings/store.ts';
import {notify}from '../../shared/notify.ts';
import {hideDialog, showDialog}from '../../shared/ui/dialogs.ts';
import {commands, type ServerEvent}from '../../shared/protocol/protocol.ts';
import {loadingGameHistory, server}from './server.ts';
import {getNotation}from './notation.ts';
import {boardMode}from '../board/mode.ts';
import {matchPTNMovement, matchPTNPlacement, parsePTN, parsePTNClock, parseTPS, type ParsedPTN}from '../../shared/ptn/ptn.ts';
import {goToPly, send2DAction, set2DBoard, set2DBoardPadding, set2DGameTime, set2DGameTimerTurn, set2DPlayer, set2DTimerLive, setDisable2DBoard}
	from '../board/ninja.ts';

// shortcut: what the 3D board (src/legacy/board-bridge.ts) still owns, reached as globals until they move too
interface Legacy {
	board: {
		clear(): void; create(size: number, pieces: number, capstones: number): void; initEmpty(): void; showmove(no: number, override?: boolean): void;
		undo(): void; cancelMove(): void; flatscore(): [number, number]; loadptn(parsed: ParsedPTN): void; loadtps(tps: string): void;
	};
	chathandler: {insertMoveMarker(room: string, label: string): void};
	dontanimate: boolean;
	canvas: HTMLCanvasElement | null;
	onDocumentMouseDown(e: MouseEvent): void;
	onDocumentMouseUp(e: MouseEvent): void;
	onDocumentMouseMove(e: MouseEvent): void;
	onWindowResize(): void;
	generateCamera(): void;
}
const legacy = window as unknown as Legacy;
export const is2D = (): boolean => boardMode.is2D;

const BOARD_PADDING = 10;
// PTN Ninja's fixed animation, and how long before its end the move sound plays
export const PTN_NINJA_ANIMATION_DURATION = 300;
export const SOUND_OFFSET_BEFORE_ANIMATION_END = 100;
const STANDARD: Record<number, [number, number]> = {3: [10, 0], 4: [15, 0], 5: [21, 1], 6: [30, 1], 7: [40, 2], 8: [50, 2]};
const RESULTS = ['0-1', '1-0', '1/2-1/2', 'F-0', '0-F', 'R-0', '0-R', '0-0'];

const game = () => useGameStore();
// the game store's: the game panel shows what is written here
const data = () => game().data;

// switching between the boards: server moves wait until the new board is ready
export const boardSwitch = {switching: false, pending: [] as Extract<ServerEvent, {type: 'place' | 'spread'}>[]};

export function resetGameDataToDefault(): void{
	game().resetData();
}

// a scratch board from the New Game form (src/features/create-game)
export function playScratch(options: {size: string | number; pieces: string | number; capstones: string | number; opening: string}): void{
	resetGameDataToDefault();
	clearStoredNotation();
	clearNotationMenu();
	game().gameOverButton = false;
	const g = data();
	if(g.observing){
		server.send(commands.unobserve(g.id));
		g.observing = false;
	}
	if(g.is_scratch){
		g.size = Number(options.size);
		g.pieces = Number(options.pieces);
		g.capstones = Number(options.capstones);
		g.opening = options.opening;
		g.komi = 0;
		g.id = 0;
		initBoard();
		if(is2D()){set2DPlayer(null);}
		storeNotation();
	}
	else{
		notify('warning', 'You can`t play a scratch game while playing an online game');
	}
	hideDialog('creategamemodal');
}

export function initBoard(): void{
	const g = data();
	if(!is2D()){
		legacy.board.clear();
		legacy.board.create(g.size, g.pieces, g.capstones);
		legacy.board.initEmpty();
		return;
	}
	set2DBoard(`[Size "${g.size}"][Komi "${g.komi / 2}"][Flats "${g.pieces}"][Caps "${g.capstones}"]${g.opening !== 'swap' ? `[Opening "${g.opening}"]` : ''}`);
	setDisable2DBoard(g.my_color === 'black');
	if(!g.is_scratch){set2DPlayer(g.my_color === 'white' ? 1 : 2);}
}

export function initCounters(startMove: number): void{
	const g = data();
	g.move_start = startMove;
	g.move_count = startMove;
	g.move_shown = startMove;
}

export function incrementMoveCounter(): void{
	const g = data();
	if(g.move_shown === g.move_count){g.move_shown++;}
	g.move_count++;
	// in a scratch game you play both colors
	if(g.is_scratch){g.my_color = g.my_color === 'white' ? 'black' : 'white';}
	game().undo = 'open';
	// PTN Ninja's clock follows the turn between the server's time updates, except while replaying a game's history
	if(is2D() && !loadingGameHistory){set2DGameTimerTurn(g.move_count % 2 === 0 ? 1 : 2);}
}

// the plies of a PTN onto the move list, as PTN Ninja is given them
function notatePlies(moves: string[]): void{
	for(const ply of moves){
		// Double Black Stack: white's opening "2a1" is a stack of two black flats, which neither pattern matches.
		// Keyed off move_count, so a ply skipped below cannot shift which ply is the opening.
		const g = data();
		const dbsOpen = g.move_count === 0 && g.opening === 'double black stack' && /^2[a-h][1-8]$/.test(ply);
		if(!dbsOpen && matchPTNPlacement(ply) === null && matchPTNMovement(ply) === null){
			console.warn('unparseable: ' + ply);
			continue;
		}
		notate(ply);
		incrementMoveCounter();
	}
}

// the PTN or TPS in the New Game form's Load Game box
export function load(): void{
	if(!data().is_scratch && !data().observing){
		notify('warning', "TPS/PTN won't be displayed in the middle of an online game");
		return;
	}
	clearStoredNotation();
	resetGameDataToDefault();
	clearNotationMenu();
	game().gameOverButton = false;
	hideDialog('creategamemodal');
	server.unobserve();

	const box = document.getElementById('loadptntext') as HTMLTextAreaElement;
	const text = box.value;
	const isTPS = /([,x12345678SC/]+)\s+(\d+)\s+(\d+|-)/.test(text);
	const parsed = parsePTN(text);
	const g = data();
	if(!isTPS){
		const tags = parsed.tags;
		if(!tags.Size){
			notify('warning', 'Invalid PTN: no size tag found');
			return;
		}
		game().setNames(tags.Player1, tags.Player2);
		// the Clock tag is a time control: its base starts both clocks, the rest goes in the rules row
		const clock = parsePTNClock(tags.Clock);
		if(clock){
			Object.assign(g, {time: clock.time, increment: clock.increment, incrementScales: clock.incrementScales,
				triggerMove: clock.triggerMove, timeAmount: clock.timeAmount});
			game().setClocks(clock.time * 1000, clock.time * 1000, true);
		}
		g.size = Number(tags.Size);
		// komi is kept doubled everywhere, as the server sends it; the tag holds the whole value
		g.komi = (Number(tags.Komi) || 0) * 2;
		g.pieces = Number(tags.Flats) || STANDARD[g.size][0];
		g.capstones = Number(tags.Caps) || STANDARD[g.size][1];
		// how white's first ply is written depends on it, so it is set before any ply is read
		g.opening = (tags.Opening || 'swap').trim().toLowerCase();
	}

	if(is2D()){
		if(!isTPS){
			if(RESULTS.includes(parsed.moves[parsed.moves.length - 1])){parsed.moves.pop();}
			notatePlies(parsed.moves);
			set2DBoard(text);
			send2DAction('LAST');
		}
		else{
			g.size = parseTPS(text).size;
			[g.pieces, g.capstones] = STANDARD[g.size];
			set2DBoard(`[Size "${g.size}"][Flats "${g.pieces}"][Caps "${g.capstones}"] [TPS "${text}"]`);
		}
	}
	else{
		legacy.dontanimate = true;
		if(!isTPS){legacy.board.loadptn(parsed);}
		else{legacy.board.loadtps(text);}
		legacy.dontanimate = false;
	}
	box.value = '';
}

// the game as stored after each move, onto the board now in use
export function loadCurrentGameState(): void{
	const currentGame = localStorage.getItem('currentGame');
	if(!currentGame){
		notify('warning', 'No current game found in local storage');
		return;
	}
	const parsed = parsePTN(currentGame);
	const g = data();
	// only when the tag is there, so a live game's opening is never overwritten
	if(parsed.tags.Opening){g.opening = parsed.tags.Opening.trim().toLowerCase();}
	clearNotationMenu();
	initCounters(0);
	if(is2D()){
		set2DBoard(currentGame);
		send2DAction('LAST');
		notatePlies(parsed.moves);
		if(g.is_scratch || checkIfMyMove()){setDisable2DBoard(false);}
	}
	else{
		legacy.dontanimate = true;
		legacy.board.loadptn(parsed);
		legacy.dontanimate = false;
	}
	game().setNames(parsed.tags.Player1 || 'You', parsed.tags.Player2 || 'You');
	// clearNotationMenu zeroed the clocks: back to the server's last time, on both boards
	game().runClock();
	forward2DGameTime();
}

export function processPendingServerMoves(): void{
	boardSwitch.switching = false;
	while(boardSwitch.pending.length > 0){server.processGameMove(boardSwitch.pending.shift()!);}
}

export function adjustBoardWidth(): void{
	if(is2D()){
		set2DBoardPadding();
		return;
	}
	legacy.generateCamera();
}

// the clocks, counted down by the game store, into PTN Ninja
export function forward2DGameTime(): void{
	const now = game().clocksNow();
	if(!is2D() || !now){return;}
	const g = data();
	set2DGameTime({time1: now.white, time2: now.black, timerTurn: g.move_count % 2 === 0 ? 1 : 2});
	set2DTimerLive(g.move_count > 0 && !g.is_game_end);
}

export function clearNotationMenu(): void{
	game().clearNotation();
	game().draw = 'open';
	game().stopClock();
	if(is2D()){set2DTimerLive(false);}
	// black at the bottom until a game says otherwise
	game().bottom = 'black';
	game().setNames('You', 'You');
	game().setClocks(0, 0, true);
	hideDialog('gameoveralert');
}

export function clearStoredNotation(): void{
	localStorage.removeItem('currentGame');
}

export function storeNotation(txt?: string): void{
	localStorage.setItem('currentGame', txt || getNotation());
}

// onto the move list (src/features/game/MoveList.vue)
export function notate(txt: string): void{
	if(RESULTS.includes(txt) && txt !== '0-0'){
		game().ended = txt;
		return;
	}
	const g = data();
	// a position loaded from TPS, in place of the ply before it
	if(txt === 'load'){
		game().notate(g.move_count - 1, txt);
		return;
	}
	game().notate(g.move_count, txt);
	// the last move, for the game's chat
	if(!g.is_scratch && g.chatRoom){
		g.lastMoveLabel = Math.floor(g.move_count / 2) + 1 + (g.move_count % 2 === 0 ? '. ' : '... ') + txt;
	}
}

export function setShownMove(moveId: number): void{
	data().move_shown = moveId;
}

export function firstMove(): void{
	const g = data();
	setShownMove(g.move_start);
	if(is2D()){
		send2DAction('FIRST');
		setDisable2DBoard(true);
		return;
	}
	legacy.board.showmove(g.move_start, true);
}

export function lastMove(): void{
	const g = data();
	setShownMove(g.move_count);
	if(is2D()){
		send2DAction('LAST');
		if(checkIfMyMove()){setDisable2DBoard(false);}
		return;
	}
	legacy.board.showmove(g.move_count, true);
}

const inRange = (moveId: number) => {
	const g = data();
	return g.move_count > g.move_start && moveId <= g.move_count && moveId >= g.move_start;
};

export function previousMove(): void{
	const moveId = data().move_shown - 1;
	if(!inRange(moveId)){return;}
	setShownMove(moveId);
	if(is2D()){
		send2DAction('PREV');
		setDisable2DBoard(true);
		return;
	}
	legacy.board.showmove(moveId, true);
}

export function nextMove(): void{
	const moveId = data().move_shown + 1;
	if(!inRange(moveId)){return;}
	setShownMove(moveId);
	if(is2D()){
		send2DAction('NEXT');
		if(moveId === data().move_count && checkIfMyMove()){setDisable2DBoard(false);}
		return;
	}
	legacy.board.showmove(moveId, true);
}

// a move picked on the move list
export function showMove(moveId: number): void{
	if(is2D()){
		setDisable2DBoard(true);
		goToPly(moveId - 1);
		setShownMove(moveId);
		if(moveId === data().move_count && checkIfMyMove()){setDisable2DBoard(false);}
	}
	else{
		setShownMove(moveId);
		legacy.board.showmove(moveId, true);
	}
}

// the undo button: straight away on a scratch board, asked of the opponent in a game
export function undoButton(): void{
	if(data().is_scratch){undoMove();}
	else{server.undo();}
}

export function undoMove(): void{
	const g = data();
	// not before the place the game started from
	if(g.move_count <= g.move_start){return;}
	// a marker in the game's chat
	if(!g.is_scratch && g.chatRoom){
		const undone = g.move_count - 1;
		legacy.chathandler.insertMoveMarker(g.chatRoom, 'Undo ' + (Math.floor(undone / 2) + 1) + (undone % 2 === 0 ? '.' : '...'));
	}
	const wasViewingHistory = g.move_shown !== g.move_count;
	const oldViewPos = g.move_shown;
	// the ply goes before PTN Ninja is sent to the end, or it may announce a game over
	if(is2D()){send2DAction('DELETE_PLY', g.move_count - 1);}
	lastMove();
	g.move_count--;
	// still looking back, if you were and the move is still there
	const keepView = wasViewingHistory && oldViewPos <= g.move_count;
	g.move_shown = keepView ? oldViewPos : g.move_count;
	if(!is2D()){
		legacy.board.undo();
		if(keepView){legacy.board.showmove(oldViewPos, true);}
	}
	if(g.is_scratch){g.my_color = g.my_color === 'white' ? 'black' : 'white';}
	// the ply off the list, and the result before it: the game goes on
	if(game().unnotate()){g.is_game_end = false;}
	storeNotation();
	if(is2D()){
		// the clock back to the undone side; the server's next time update corrects the times
		set2DGameTimerTurn(g.move_count % 2 === 0 ? 1 : 2);
		// PTN Ninja no longer echoes the page's own DELETE_PLY, so the board comes back here
		if(!g.observing && checkIfMyMove()){setDisable2DBoard(false);}
	}
}

export function checkIfMyMove(): boolean{
	return game().myMove;
}

// whose piece the first two moves place is the other side's
export function isWhitePieceToMove(): boolean{
	const count = data().move_count;
	if(count === 0){return false;}
	if(count === 1){return true;}
	return count % 2 === 0;
}

export function sendMove(move: string): void{
	if(data().is_scratch){return;}
	server.send(commands.move(data().id, move));
}

const hidden = (id: string) => document.getElementById(id)!.hasAttribute('hidden');

// the 3D board's room beside the notation or the settings drawer
export function getLeftPadding(): number{
	return (hidden('rmenu') && hidden('settings-drawer') ? 0 : 209) + BOARD_PADDING;
}

// and beside the chat
export function getRightPadding(): number{
	return (hidden('cmenu') ? 0 : 24 + useSettingsStore().values.chatWidth) + BOARD_PADDING;
}

export function gameOver(preMessage?: string): void{
	const g = data();
	notify('info', (preMessage === undefined ? '' : preMessage + ' ') + 'Game over! ' + g.result);
	g.is_game_end = true;
	if(is2D()){setDisable2DBoard(true);}
	notate(g.result);
	storeNotation();
}

// the game over dialog: who won and how
export function handleGameOverState(): void{
	const g = data();
	game().gameOverButton = true;
	let msg = "Game over <span class='bold'>" + g.result + '</span><br>';
	let type;
	if(g.result === 'R-0' || g.result === '0-R'){
		type = 'making a road';
	}
	else if(g.result === 'F-0' || g.result === '0-F'){
		if(!is2D()){g.flatCount = legacy.board.flatscore();}
		let komi = '';
		if(g.komi > 0){
			komi = '+' + ((Math.floor(g.komi / 2) || (g.komi & 1 ? '' : '0')) + (g.komi & 1 ? '&frac12;' : ''));
		}
		type = 'having more top flats (' + g.flatCount![0] + ' to ' + g.flatCount![1] + komi + ')';
	}
	else if(g.result === '1-0' || g.result === '0-1'){
		type = 'resignation or time';
	}

	const whiteWon = g.result === 'R-0' || g.result === 'F-0' || g.result === '1-0';
	if(g.result === '1/2-1/2'){
		msg += 'The game is a draw!';
	}
	else if(g.result === '0-0'){
		msg += 'The game is aborted!';
	}
	else if(g.observing === true){
		msg += (whiteWon ? 'White' : 'Black') + ' wins by ' + type;
	}
	else{
		msg += ((g.my_color === 'white') === whiteWon ? 'You win by ' : 'Your opponent wins by ') + type;
	}
	// a rematch, but not with a bot
	const stored = JSON.parse(localStorage.getItem('current-game-data') as string);
	if(!g.observing && stored && !stored.bot){
		document.getElementById('rematch')!.style.display = 'block';
	}
	document.getElementById('gameoveralert-text')!.innerHTML = msg;
	showDialog('gameoveralert');
	g.is_scratch = true;
}

export function onKeyUp(e: KeyboardEvent): void{
	switch(e.keyCode){
		case 27:// Esc
			if(!is2D()){legacy.board.cancelMove();}
			break;
		case 38:// up
			previousMove();
			break;
		case 40:// down
			nextMove();
			break;
	}
}

// the 3D board's listeners, before the other board starts
export function removeEventListeners(): void{
	const canvas = legacy.canvas;
	if(canvas){
		canvas.removeEventListener('mousedown', legacy.onDocumentMouseDown, false);
		canvas.removeEventListener('mouseup', legacy.onDocumentMouseUp, false);
		canvas.removeEventListener('mousemove', legacy.onDocumentMouseMove, false);
	}
	removeEventListener('resize', legacy.onWindowResize, false);
	removeEventListener('keyup', onKeyUp, false);
}
