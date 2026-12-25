// Playing a game on either board: starting it, loading PTN or TPS, the move list, stepping, undo and game over.
// The board in use (src/features/board/board-api.ts) shows each step.
import {useGameStore, type GameData}from './store.ts';
import {useSettingsStore}from '../settings/store.ts';
import {notify}from '../../shared/notify.ts';
import {hideDialog, showDialog}from '../../shared/ui/dialogs.ts';
import {commands}from '../../shared/protocol/protocol.ts';
import {send}from './send.ts';
import {STANDARD_PIECES}from './tak-game.ts';
import {board, type ServerMove}from '../board/board-api.ts';
import {ptnText}from '../create-game/form.ts';
import {usePanelsStore}from '../layout/panels.ts';
import {useChatStore}from '../chat/store.ts';
import {matchPTNMovement, matchPTNPlacement, parsePTN, parsePTNClock}from '../../shared/ptn/ptn.ts';

const BOARD_PADDING = 10;
export const RESULTS = ['0-1', '1-0', '1/2-1/2', 'F-0', '0-F', 'R-0', '0-R', '0-0'];

const game = () => useGameStore();
// the game store's: the game panel shows what is written here
const data = () => game().data;

// server moves wait while the board switches
export const boardSwitch = {switching: false, pending: [] as ServerMove[]};

export function resetGameDataToDefault(): void{
	game().resetData();
}

// a scratch board from the New Game form (src/features/create-game)
export function playScratch(options: {size: string | number; pieces: string | number; capstones: string | number; opening: string}): void{
	resetGameDataToDefault();
	clearNotationMenu();
	game().gameOverButton = false;
	const g = data();
	if(g.observing){
		send(commands.unobserve(g.id));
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
	}
	else{
		notify('warning', 'You can`t play a scratch game while playing an online game');
	}
	hideDialog('creategamemodal');
}

// the game's rules as PTN tags; komi is kept doubled, as the server sends it
export const rulesTags = (g: GameData): string =>
	`[Size "${g.size}"][Komi "${g.komi / 2}"][Flats "${g.pieces}"][Caps "${g.capstones}"]${g.opening !== 'swap' ? `[Opening "${g.opening}"]` : ''}`;

export function initBoard(): void{
	board().init();
}

// stops watching the game on the board, if any
export function unobserve(): void{
	const id = data().id;
	if(id !== 0 && id !== null){send(commands.unobserve(id));}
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
}

// the plies of a PTN onto the move list, for a board that doesn't read them itself
export function notatePlies(moves: string[]): void{
	for(const ply of moves){
		// Double Black Stack opens "2a1", which neither pattern matches. Keyed off move_count so a skipped ply can't shift it.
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

// the Load Game box's PTN or TPS, or the given text
export function load(text = ptnText.value): void{
	if(!data().is_scratch && !data().observing){
		notify('warning', "TPS/PTN won't be displayed in the middle of an online game");
		return;
	}
	resetGameDataToDefault();
	clearNotationMenu();
	game().gameOverButton = false;
	hideDialog('creategamemodal');
	unobserve();

	const isTPS = /([,x12345678SC/]+)\s+(\d+)\s+(\d+|-)/.test(text);
	if(isTPS){board().loadTPS(text);}
	else{
		const parsed = parsePTN(text);
		const tags = parsed.tags;
		if(!tags.Size){
			notify('warning', 'Invalid PTN: no size tag found');
			return;
		}
		const g = data();
		game().setNames(tags.Player1, tags.Player2);
		// Clock is a time control: its base starts both clocks, the rest is rules
		const clock = parsePTNClock(tags.Clock);
		if(clock){
			Object.assign(g, {time: clock.time, increment: clock.increment, incrementScales: clock.incrementScales,
				triggerMove: clock.triggerMove, timeAmount: clock.timeAmount});
			game().setClocks(clock.time * 1000, clock.time * 1000, true);
		}
		g.size = Number(tags.Size);
		// komi is kept doubled, as the server sends it
		g.komi = (Number(tags.Komi) || 0) * 2;
		g.pieces = Number(tags.Flats) || STANDARD_PIECES[g.size][0];
		g.capstones = Number(tags.Caps) || STANDARD_PIECES[g.size][1];
		// set before any ply is read: it changes how white's first ply is written
		g.opening = (tags.Opening || 'swap').trim().toLowerCase();
		board().loadPTN(parsed, text);
	}
	ptnText.value = '';
}

// the game's PTN, taken from the other board as it switched, onto the board now in use
export function restoreGame(ptn: string): void{
	const parsed = parsePTN(ptn);
	const g = data();
	// only if tagged, so a live game's opening is kept
	if(parsed.tags.Opening){g.opening = parsed.tags.Opening.trim().toLowerCase();}
	clearNotationMenu();
	initCounters(0);
	board().loadPTN(parsed, ptn);
	game().setNames(parsed.tags.Player1 || 'You', parsed.tags.Player2 || 'You');
	// clearNotationMenu zeroed the clocks: restore the server's last time
	game().runClock();
	board().syncClocks();
}

export function clearNotationMenu(): void{
	game().clearNotation();
	game().draw = 'open';
	game().stopClock();
	// black at the bottom until a game says otherwise
	game().bottom = 'black';
	game().setNames('You', 'You');
	game().setClocks(0, 0, true);
	hideDialog('gameoveralert');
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
	setShownMove(data().move_start);
	board().show('FIRST');
}

export function lastMove(): void{
	setShownMove(data().move_count);
	board().show('LAST');
}

const inRange = (moveId: number) => {
	const g = data();
	return g.move_count > g.move_start && moveId <= g.move_count && moveId >= g.move_start;
};

export function previousMove(): void{
	const moveId = data().move_shown - 1;
	if(!inRange(moveId)){return;}
	setShownMove(moveId);
	board().show('PREV');
}

export function nextMove(): void{
	const moveId = data().move_shown + 1;
	if(!inRange(moveId)){return;}
	setShownMove(moveId);
	board().show('NEXT');
}

// a move picked on the move list
export function showMove(moveId: number): void{
	setShownMove(moveId);
	board().show();
}

export function undoMove(): void{
	const g = data();
	// not before the place the game started from
	if(g.move_count <= g.move_start){return;}
	// a marker in the game's chat
	if(!g.is_scratch && g.chatRoom){
		const undone = g.move_count - 1;
		useChatStore().insertMoveMarker(g.chatRoom, 'Undo ' + (Math.floor(undone / 2) + 1) + (undone % 2 === 0 ? '.' : '...'));
	}
	const wasViewingHistory = g.move_shown !== g.move_count;
	const oldViewPos = g.move_shown;
	g.move_count--;
	// still looking back, if you were and the move is still there
	const keepView = wasViewingHistory && oldViewPos <= g.move_count;
	g.move_shown = keepView ? oldViewPos : g.move_count;
	board().undo(keepView);
	if(g.is_scratch){g.my_color = g.my_color === 'white' ? 'black' : 'white';}
	// the ply off the list, and the result before it: the game goes on
	if(game().unnotate()){g.is_game_end = false;}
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

// your last move, and the plies before it: the server doesn't confirm moves, so one sent into a dead
// connection is only missed once the game is back
let lastSent: {id: number; ply: number; move: string} | null = null;

export function sendMove(move: string): void{
	const g = data();
	if(g.is_scratch){return;}
	lastSent = {id: g.id, ply: g.move_count, move};
	send(commands.move(g.id, move));
}

// taking it back, so it must not be sent again
export function forgetSentMove(): void{
	lastSent = null;
}

// your last move, if the game the server just replayed stops short of it
export function lostMove(): string | null{
	const g = data();
	// while the board switches the replay is still waiting, so the count is not the server's
	if(!lastSent || boardSwitch.switching || lastSent.id !== g.id || lastSent.ply !== g.move_count || !checkIfMyMove()){return null;}
	return lastSent.move;
}

// the 3D board's room beside the notation or the settings drawer
export function getLeftPadding(): number{
	const panels = usePanelsStore();
	return (panels.notation || panels.settingsOpen ? 209 : 0) + BOARD_PADDING;
}

// and beside the chat
export function getRightPadding(): number{
	return (usePanelsStore().chat ? 24 + useSettingsStore().values.chatWidth : 0) + BOARD_PADDING;
}

export function gameOver(preMessage?: string): void{
	const g = data();
	notify('info', (preMessage === undefined ? '' : preMessage + ' ') + 'Game over! ' + g.result);
	g.is_game_end = true;
	notate(g.result);
}

// the game over dialog: who won and how
export function handleGameOverState(): void{
	const g = data();
	game().gameOverButton = true;
	let msg = '';
	let type;
	if(g.result === 'R-0' || g.result === '0-R'){
		type = 'making a road';
	}
	else if(g.result === 'F-0' || g.result === '0-F'){
		g.flatCount = board().flatCount() ?? g.flatCount;
		let komi = '';
		if(g.komi > 0){
			komi = '+' + ((Math.floor(g.komi / 2) || (g.komi & 1 ? '' : '0')) + (g.komi & 1 ? '½' : ''));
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
	const last = game().lastGame;
	if(!g.observing && last && !last.bot){
		game().rematchShown = true;
	}
	game().gameOverResult = g.result;
	game().gameOverText = msg;
	showDialog('gameoveralert');
	g.is_scratch = true;
}

export function onKeyUp(e: KeyboardEvent): void{
	switch(e.keyCode){
		case 27:// Esc
			board().cancelMove();
			break;
		case 38:// up
			previousMove();
			break;
		case 40:// down
			nextMove();
			break;
	}
}

// the board's listeners, before the other board starts
export function removeEventListeners(): void{
	board().removeListeners();
	removeEventListener('keyup', onKeyUp, false);
}
