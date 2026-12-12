// What the server says, sent where it belongs: a game starting, its moves, clocks and end onto the board
// (./play.ts), chat to the chat, and the game's own commands back: seeks, draw, undo, resign, rematch.
// Logging in and the lobby's lists are the session and lobby stores' own. It replaces the old server.js.
import {connection}from '../../shared/connection/connection.ts';
import {commands, parse, type GameInfo, type SeekRequest, type ServerEvent}from '../../shared/protocol/protocol.ts';
import {notify}from '../../shared/notify.ts';
import {hideDialog, showDialog}from '../../shared/ui/dialogs.ts';
import {toPTN}from '../../shared/ptn/ptn.ts';
import {useSettingsStore}from '../settings/store.ts';
import {playMoveSound}from '../settings/page.ts';
import {useGameStore, type GameData}from './store.ts';
import {appendPly, set2DBoard, set2DGameTime, set2DTimerLive, setDisable2DBoard}from '../board/ninja.ts';
import {boardSwitch, checkIfMyMove, clearNotationMenu, clearStoredNotation, forward2DGameTime, gameOver, handleGameOverState, incrementMoveCounter,
	initBoard, is2D, notate, PTN_NINJA_ANIMATION_DURATION, resetGameDataToDefault, SOUND_OFFSET_BEFORE_ANIMATION_END, storeNotation, undoMove}from './play.ts';

// shortcut: the 3D board, from src/legacy/board-bridge.ts, until it is imported
interface Legacy {
	board: {
		serverPmove(file: string, rank: number, stone: string | undefined, history: boolean): void;
		serverMmove(f1: string, r1: number, f2: string, r2: number, drops: number[], history: boolean): void;
	};
	animation: {whenComplete(done: () => void): void};
}
const legacy = window as unknown as Legacy;

// true from a game's start until its first clock: the server is replaying the moves so far
export let loadingGameHistory = false;

const game = () => useGameStore();
const data = (): GameData => game().data;
const byId = (id: string) => document.getElementById(id)!;

// "Server unresponsive" when a command goes 4 seconds without a reply
let waiting: ReturnType<typeof setInterval> | null = null;
function waitForReply(){
	waiting ??= setInterval(() => notify('danger', 'Server unresponsive'), 4000);
}
function gotReply(){
	if(waiting !== null){
		clearInterval(waiting);
		waiting = null;
	}
}

// the game's rules as PTN tags, with the players
const header = (g: GameData, white: string, black: string) =>
	`[Size "${g.size}"][Komi "${g.komi / 2}"][Flats "${g.pieces}"][Caps "${g.capstones}"]${g.opening !== 'swap' ? `[Opening "${g.opening}"]` : ''}[Player1 "${white}"][Player2 "${black}"]`;

function setRules(g: GameData, info: GameInfo){
	Object.assign(g, {id: info.id, size: info.size, time: info.time, increment: info.increment, incrementScales: info.incrementScales,
		komi: info.komi, pieces: info.pieces, capstones: info.capstones, triggerMove: info.triggerMove, timeAmount: info.timeAmount, opening: info.opening,
		// 0 or 1: rematch sends them back as they are
		unrated: +info.unrated, tournament: +info.tournament});
}

// both clocks at the game's time, on PTN Ninja too, where they run once the first clock comes
function startClocks(white: string, black: string){
	const g = data(), time = g.time!;
	game().setClocks(time * 1000, time * 1000);
	if(is2D()){
		set2DBoard(header(g, white, black));
		set2DTimerLive(false);
		set2DGameTime({time1: time * 1000, time2: time * 1000, timerTurn: 1});
	}
}

// the last move, then the result, into the game's chat
function chatResult(g: GameData){
	if(g.lastMoveLabel !== g.lastShownMoveLabel && g.lastMoveLabel){
		window.chathandler.insertMoveMarker(g.chatRoom!, g.lastMoveLabel);
		g.lastShownMoveLabel = g.lastMoveLabel;
	}
	window.chathandler.insertMoveMarker(g.chatRoom!, g.result);
}

const SESSION_EVENTS = ['registered', 'registrationError', 'resetTokenError', 'authenticationFailure', 'wrongPassword', 'alreadyLoggedIn',
	'passwordChanged', 'resetTokenSent', 'wrongToken', 'passwordReset', 'onlinePlayers'];

export const server = {
	timeoutvar: undefined as ReturnType<typeof setInterval> | undefined,
	// who you are, from the session store (src/features/session)
	get myname(){return window.playtakSession.name;},
	get loggedin(){return window.playtakSession.loggedIn;},
	newSeek: false,

	// a place or spread event
	processGameMove(move: Extract<ServerEvent, {type: 'place' | 'spread'}>){
		const g = data();
		if(is2D()){
			let ply;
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
			storeNotation();
			if(!loadingGameHistory){
				if(useSettingsStore().values.ninjaAnimations === true){setTimeout(playMoveSound, PTN_NINJA_ANIMATION_DURATION - SOUND_OFFSET_BEFORE_ANIMATION_END);}
				else{playMoveSound();}
			}
			setDisable2DBoard(!checkIfMyMove() || g.move_shown !== g.move_count);
		}
		else if(move.type === 'place'){
			legacy.board.serverPmove(move.square.charAt(0), Number(move.square.charAt(1)), ({wall: 'W', cap: 'C'} as Record<string, string>)[move.stone], loadingGameHistory);
		}
		else{
			legacy.board.serverMmove(move.from.charAt(0), Number(move.from.charAt(1)), move.to.charAt(0), Number(move.to.charAt(1)), move.drops, loadingGameHistory);
		}
		// The server sends the time just before the move, while the clock was still stopped, so it starts
		// again here for the side now to move. Not while the game so far is replayed: its first clock ends that.
		if(!loadingGameHistory && game().serverClock && !data().is_game_end){
			game().runClock();
			forward2DGameTime();
		}
	},

	connect(){
		window.playtakSession.connect();
	},
	logout(){
		window.playtakSession.logOut();
		byId('removeSeek').removeAttribute('disabled');
		byId('createSeek').removeAttribute('disabled');
	},
	loginbutton(){
		server.logout();
		window.playtakSession.showLanding();
	},
	endAwaitedGame(message: string){
		Object.assign(data(), {awaiting_reconnect: false, is_scratch: true, observing: false, id: 0});
		if(is2D()){setDisable2DBoard(false);}
		notify('info', message);
	},
	keepalive(){
		if(connection.state === WebSocket.OPEN){server.send(commands.ping());}
	},

	// a line from the server, and its event if it is already parsed
	msg(e: string, ev: ServerEvent = parse(e.replace(/[\n\r]+$/, ''))){
		const g = data();
		// moves, clocks and results of a game other than the one on the board
		if('gameId' in ev && ev.gameId !== g.id){return;}
		switch(ev.type){
			case 'ok':
			case 'gameListAdd':
			case 'gameListRemove':
			case 'seekAdded':
			case 'seekRemoved':
			// nothing shows these
			case 'cmdReply':
				break;
			case 'gameStart': {
				resetGameDataToDefault();
				clearStoredNotation();
				clearNotationMenu();
				localStorage.removeItem('current-game-data');
				console.log('Game Start: ' + e);
				byId('rematch').removeAttribute('disabled');
				game().gameOverButton = false;
				byId('rematch').style.display = 'none';
				byId('removeSeek').setAttribute('hidden', 'true');
				hideDialog('joingame-modal');
				const {white, black} = ev.game;
				const d = data();
				setRules(d, ev.game);
				Object.assign(d, {opponent: white === server.myname ? black : white, my_color: ev.myColor, bot: +ev.bot, is_scratch: false, observing: false});
				// with the names: switching board rebuilds the game from this, and before the first move it is all there is
				storeNotation(header(d, white, black));
				initBoard();
				loadingGameHistory = true;
				localStorage.setItem('current-game-data', JSON.stringify(d));
				console.log('Game ID ' + d.id);
				game().bottom = ev.myColor;
				game().setNames(white, black);
				document.title = 'Tak: ' + white + ' vs ' + black;
				startClocks(white, black);
				const room = 'priv-' + (ev.myColor === 'white' ? black : white);
				window.chathandler.createRoom(room);
				window.chathandler.selectRoom(room);
				d.chatRoom = room;
				window.chathandler.insertGameSeparator(room, d.id);
				const chime = byId('chime-sound') as HTMLAudioElement;
				chime.currentTime = 0;
				void chime.play();
				byId('createSeek').setAttribute('disabled', 'disabled');
				byId('removeSeek').setAttribute('disabled', 'disabled');
				break;
			}
			case 'observe': {
				resetGameDataToDefault();
				clearStoredNotation();
				clearNotationMenu();
				const {white, black} = ev.game;
				const d = data();
				setRules(d, ev.game);
				Object.assign(d, {opponent: '', my_color: 'white', bot: 1, observing: true, is_scratch: false, chatRoom: 'room-' + [white, black].sort().join('-')});
				window.chathandler.insertGameSeparator(d.chatRoom!, d.id);
				storeNotation(header(d, white, black));
				initBoard();
				loadingGameHistory = true;
				if(is2D()){setDisable2DBoard(true);}
				game().setNames(white, black);
				document.title = 'Tak: ' + white + ' vs ' + black;
				byId('rematch').style.display = 'none';
				startClocks(white, black);
				break;
			}
			case 'place':
			case 'spread':
				if(boardSwitch.switching){boardSwitch.pending.push(ev);}
				else{server.processGameMove(ev);}
				break;
			case 'clock':
				loadingGameHistory = false;
				game().clockFromServer(ev.white, ev.black);
				forward2DGameTime();
				break;
			case 'undoRequested':
				notify('info', 'Your opponent requests to undo the last move');
				game().undo = 'theirs';
				break;
			case 'undoRemoved':
				notify('info', 'Your opponent removes undo request');
				game().undo = 'open';
				break;
			case 'undone':
				undoMove();
				notify('info', 'The last move has been undone');
				game().undo = 'open';
				break;
			case 'drawOffered':
				game().draw = 'theirs';
				notify('info', 'Draw is offered by your opponent');
				break;
			case 'drawRemoved':
				game().draw = 'open';
				notify('info', 'Draw offer is taken back by your opponent');
				break;
			case 'timeGiven': {
				const seconds = Math.round(ev.ms / 1000);
				notify('info', ev.to === g.my_color ? 'Your opponent gave you ' + seconds + ' seconds' : 'You gave your opponent ' + seconds + ' seconds');
				break;
			}
			case 'gameOver':
				g.result = ev.result;
				if(!g.is_scratch && g.chatRoom){
					window.chathandler.insertTimeMarker(g.chatRoom);
					chatResult(g);
				}
				game().stopClock();
				if(is2D()){set2DTimerLive(false);}
				document.title = 'Play Tak';
				if(!is2D() || !g.is_game_end){
					// the dialog once the last move has landed
					legacy.animation.whenComplete(() => {
						handleGameOverState();
						gameOver();
						// an offer still open ends with the game
						if(game().draw !== 'open'){game().draw = '';}
					});
				}
				server.newSeek = false;
				byId('createSeek').removeAttribute('disabled');
				byId('removeSeek').setAttribute('hidden', 'true');
				break;
			case 'abandoned': {
				document.title = 'Play Tak';
				g.result = g.my_color === 'white' ? '1-0' : '0-1';
				const msg = 'Game abandoned by ' + ev.player + '.' + (g.observing ? '' : ' You win!');
				if(!g.is_scratch && g.chatRoom){
					chatResult(g);
					window.chathandler.insertTimeMarker(g.chatRoom);
				}
				game().stopClock();
				if(is2D()){set2DTimerLive(false);}
				legacy.animation.whenComplete(() => {
					byId('gameoveralert-text').innerHTML = msg;
					showDialog('gameoveralert');
					gameOver();
				});
				break;
			}
			case 'loginPrompt':
				clearInterval(server.timeoutvar);
				server.timeoutvar = setInterval(server.keepalive, 10000);
				break;
			case 'welcome':
				// your own game is replayed by the server on login; a watched one has to be asked for
				if(g.awaiting_reconnect && g.observing){server.send(commands.observe(g.id));}
				break;
			case 'message':
				if(ev.text === 'Your game is resumed' && is2D() && checkIfMyMove()){setDisable2DBoard(false);}
				notify('info', 'Server says: ' + ev.text);
				break;
			case 'error':
				notify('danger', 'Server says: ' + ev.text);
				break;
			case 'shout':
				window.chathandler.received('global', '', ev.player, ev.text);
				break;
			case 'shoutRoom':
				window.chathandler.received('room', ev.room, ev.player, ev.text);
				break;
			case 'tell':
				window.chathandler.received('priv', ev.player, ev.player, ev.text);
				break;
			case 'told':
				window.chathandler.received('priv', ev.player, server.myname!, ev.text);
				break;
			case 'sudoReply':
				window.chathandler.received('admin', 'admin', '>', ev.text);
				break;
			case 'acceptRematch':
				server.acceptseek(ev.seekId);
				break;
			case 'rematchCreated':
				notify('info', 'Rematch seek created!');
				break;
			case 'online':
				// the servers replay a returning player's game before the Online count, so it is gone
				// shortcut: on Java an Online broadcast could slip in between Welcome and the replay; check the game id with the server if that shows up
				if(server.loggedin && g.awaiting_reconnect && !g.observing){server.endAwaitedGame('Your game ended while you were disconnected');}
				break;
			case 'nok':
				// the Observe sent after a reconnect found no such game
				if(g.awaiting_reconnect && g.observing){server.endAwaitedGame('The game you were watching has ended');}
				else{console.error('Unknown message from server: ' + e);}
				break;
			case 'joinedRoom': {
				const id = 'room-' + ev.room;
				window.chathandler.createRoom(id);
				window.chathandler.selectRoom(id);
				break;
			}
			case 'isMod':
				window.chathandler.createRoom('admin-admin');
				break;
			default:
				// logging in, registering and passwords: the session store has these (src/features/session)
				if(!SESSION_EVENTS.includes(ev.type)){console.error('Unknown message from server: ' + e);}
		}
	},
	messagePlayer(player: string){
		hideDialog('online-players-modal');
		window.chathandler.showPanel();
		const id = 'priv-' + player;
		window.chathandler.createRoom(id);
		window.chathandler.selectRoom(id);
	},
	chat(type: string, name: string, msg: string){
		if(type === 'global'){server.send(commands.shout(msg));}
		else if(type === 'room'){server.send(commands.shoutRoom(name, msg));}
		else if(type === 'priv'){server.send(commands.tell(name, msg));}
		else if(type === 'admin'){server.send(msg);}
		else{console.log('undefined chat type');}
	},
	leaveroom(room: string){
		server.send(commands.leaveRoom(room));
	},
	send(line: string){
		if(connection.send(line)){waitForReply();}
		else{server.error('You are not logged on to the server');}
	},
	error(e: string){
		notify('danger', e);
	},
	// a seek from the New Game form (src/features/create-game)
	seek(request: SeekRequest){
		// one at a time
		if(server.newSeek){return;}
		server.send(commands.seek(request));
		hideDialog('creategamemodal');
		server.newSeek = true;
		byId('createSeek').setAttribute('disabled', 'disabled');
		byId('removeSeek').removeAttribute('hidden');
	},
	removeseek(){
		server.send(commands.removeSeek());
		hideDialog('creategamemodal');
		byId('createSeek').removeAttribute('disabled');
		byId('rematch').removeAttribute('disabled');
		byId('removeSeek').setAttribute('hidden', 'true');
		server.newSeek = false;
	},
	draw(){
		const g = data();
		if(g.is_scratch || g.observing){return;}
		if(game().draw === 'open'){
			game().draw = 'mine';
			server.send(commands.offerDraw(g.id));
		}
		else if(game().draw === 'mine'){
			game().draw = 'open';
			server.send(commands.removeDraw(g.id));
		}
		// accepting theirs
		else{
			game().draw = 'open';
			server.send(commands.offerDraw(g.id));
		}
	},
	undo(){
		const g = data();
		if(g.observing){return;}
		if(game().undo === 'open'){
			server.send(commands.requestUndo(g.id));
			game().undo = 'mine';
			notify('info', 'Undo request sent');
		}
		// accepting theirs
		else if(game().undo === 'theirs'){
			server.send(commands.requestUndo(g.id));
			game().undo = 'open';
		}
		else if(game().undo === 'mine'){
			server.send(commands.removeUndo(g.id));
			game().undo = 'open';
			notify('info', 'Undo request removed');
		}
	},
	resign(){
		const g = data();
		if(g.is_scratch || g.observing){return;}
		server.send(commands.resign(g.id));
	},
	giveTime(){
		const g = data();
		if(g.is_scratch || g.observing){return;}
		server.send(commands.giveTime(g.id));
	},
	acceptseek(id: number, skipDebounce?: boolean){
		// not a seek that has only just moved under the pointer
		if(!skipDebounce && window.playtakLobby.seeksChangedAt + 800 > Date.now()){return;}
		server.send(commands.accept(id));
		hideDialog('joingame-modal');
		byId('createSeek').removeAttribute('disabled');
		byId('removeSeek').setAttribute('hidden', 'true');
		game().gameOverButton = false;
	},
	unobserve(){
		const id = data().id;
		if(id !== 0 && id !== null){server.send(commands.unobserve(id));}
	},
	observegame(watch: {id: number; white: string; black: string}){
		const g = data();
		game().gameOverButton = false;
		byId('rematch').removeAttribute('disabled');
		hideDialog('watchgame-modal');
		// not while playing another
		if(g.observing === false && g.is_scratch === false){
			notify('danger', 'You are already playing a game. Please finish it before observing another game.');
			return;
		}
		if(watch.id === g.id){
			notify('danger', 'You are already observing this game.');
			return;
		}
		server.unobserve();
		server.send(commands.observe(watch.id));
		server.send(commands.joinRoom([watch.white, watch.black].sort().join('-')));
	},
	rematch(){
		const stored = localStorage.getItem('current-game-data');
		if(!stored){
			notify('danger', 'No previous game found for rematch.');
			return;
		}
		const last = JSON.parse(stored) as GameData;
		const me = server.myname!.toLowerCase();
		// the opponent's own rematch seek, aimed at you, is accepted instead
		const seek = window.playtakLobby.seeks.find((s) => s.player.toLowerCase() === last.opponent!.toLowerCase() && s.opponent?.toLowerCase() === me && s.size === Number(last.size));
		if(seek){
			server.acceptseek(seek.id, true);
			return;
		}
		// the colors swapped
		server.send(commands.rematch(last.id, {
			size: last.size, time: last.time, increment: last.increment, incrementScales: last.incrementScales, color: last.my_color === 'black' ? 'W' : 'B',
			komi: last.komi, pieces: last.pieces, capstones: last.capstones, unrated: !!last.unrated, tournament: !!last.tournament,
			triggerMove: last.triggerMove, timeAmount: last.timeAmount, opening: last.opening, opponent: last.opponent
		} as Parameters<typeof commands.rematch>[1]));
		byId('rematch').setAttribute('disabled', 'disabled');
		byId('createSeek').setAttribute('disabled', 'disabled');
		byId('removeSeek').setAttribute('hidden', 'true');
	}
};

// after the stores have listened, as the old server.js did: every line from the server, and the socket closing
export function installServer(): void{
	connection.onEvent((ev, line) => {
		gotReply();
		server.msg(line, ev);
	});
	connection.onClose(() => {
		// no reply can come on a closed socket
		gotReply();
		const g = data();
		if(g.id && !g.is_scratch && !g.is_game_end){
			// the game stays on screen, locked until the server has it again (see welcome)
			g.awaiting_reconnect = true;
			if(is2D()){setDisable2DBoard(true);}
		}
		else{
			Object.assign(g, {is_scratch: true, observing: false, id: 0});
		}
		document.title = 'Play Tak';
		game().stopClock();
		if(is2D()){set2DTimerLive(false);}
		byId('removeSeek').removeAttribute('disabled');
		byId('createSeek').removeAttribute('disabled');
	});
	Object.assign(window, {server});
}
