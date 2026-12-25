// Server events to the board, the game store and chat, and the game's commands back: seeks, draw, undo,
// resign, rematch. Login and the lobby lists belong to the session and lobby stores.
import {connection}from '../../shared/connection/connection.ts';
import {commands, parse, type GameInfo, type SeekRequest, type ServerEvent}from '../../shared/protocol/protocol.ts';
import {notify}from '../../shared/notify.ts';
import {hideDialog, showDialog}from '../../shared/ui/dialogs.ts';
import {useGameStore, type GameData}from './store.ts';
import {useChatStore, type RoomKind}from '../chat/store.ts';
import {useSessionStore}from '../session/store.ts';
import {useLobbyStore}from '../lobby/store.ts';
import {usePanelsStore}from '../layout/panels.ts';
import {board, type ServerMove}from '../board/board-api.ts';
import {boardSwitch, clearNotationMenu, forgetSentMove, gameOver, handleGameOverState, initBoard, lostMove, resetGameDataToDefault, sendMove, undoMove, unobserve}from './play.ts';
import {gotReply, PING_MS, send}from './send.ts';

const game = () => useGameStore();
const chat = () => useChatStore();
const session = () => useSessionStore();
const data = (): GameData => game().data;
const byId = (id: string) => document.getElementById(id)!;

function setRules(g: GameData, info: GameInfo){
	Object.assign(g, {id: info.id, size: info.size, time: info.time, increment: info.increment, incrementScales: info.incrementScales,
		komi: info.komi, pieces: info.pieces, capstones: info.capstones, triggerMove: info.triggerMove, timeAmount: info.timeAmount, opening: info.opening,
		// 0 or 1: rematch sends them back as they are
		unrated: +info.unrated, tournament: +info.tournament});
}

// both clocks full until the server's first Time; they run from the first move
function startClocks(){
	const ms = data().time! * 1000;
	game().clockFromServer(ms, ms);
	board().syncClocks();
}

// a chat line; the game's latest move goes in before the first message after it
function chatReceived(kind: RoomKind, roomName: string, name: string, text: string){
	const g = data(), id = `${kind}-${roomName}`;
	const move = g.chatRoom === id && g.lastMoveLabel !== g.lastShownMoveLabel ? g.lastMoveLabel ?? '' : '';
	if(chat().received(kind, roomName, name, text, move) && move){g.lastShownMoveLabel = move;}
}

// the last move, then the result, into the game's chat
function chatResult(g: GameData){
	if(g.lastMoveLabel !== g.lastShownMoveLabel && g.lastMoveLabel){
		chat().insertMoveMarker(g.chatRoom!, g.lastMoveLabel);
		g.lastShownMoveLabel = g.lastMoveLabel;
	}
	chat().insertMoveMarker(g.chatRoom!, g.result);
}

// a lost move was sent again before the welcome, whose alert would hide the news
let tellResent = false;

// sends your last move again if the server never got it, and puts it back on the board, as the server
// doesn't echo your own moves
function resendLostMove(): boolean{
	const move = lostMove();
	if(!move){return false;}
	sendMove(move);
	server.processGameMove(parse(commands.move(data().id, move)) as ServerMove);
	return true;
}

function notifyResent(){
	notify('info', 'Your last move hadn\'t reached the server, so it was sent again.');
}

const SESSION_EVENTS = ['registered', 'registrationError', 'resetTokenError', 'authenticationFailure', 'wrongPassword', 'alreadyLoggedIn',
	'passwordChanged', 'resetTokenSent', 'wrongToken', 'passwordReset', 'onlinePlayers'];

export const server = {
	timeoutvar: undefined as ReturnType<typeof setInterval> | undefined,
	// who you are, from the session store (src/features/session)
	get myname(){return session().name;},
	get loggedin(){return session().status === 'in';},

	// a place or spread event
	processGameMove(move: ServerMove){
		board().serverMove(move, game().loadingHistory);
		// The time arrives just before the move, with the clock stopped, so restart it here. Not during a replay.
		if(!game().loadingHistory && game().serverClock && !data().is_game_end){
			game().runClock();
			board().syncClocks();
		}
	},

	connect(){
		session().connect();
	},
	logout(){
		session().logOut();
	},
	loginbutton(){
		server.logout();
		session().landing = true;
	},
	endAwaitedGame(message: string){
		Object.assign(data(), {awaiting_reconnect: false, is_scratch: true, observing: false, id: 0});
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
				clearNotationMenu();
				console.log('Game Start: ' + e);
				game().rematchDisabled = false;
				game().gameOverButton = false;
				game().rematchShown = false;
				game().seekOut = false;
				hideDialog('joingame-modal');
				const {white, black} = ev.game;
				const d = data();
				setRules(d, ev.game);
				Object.assign(d, {opponent: white === server.myname ? black : white, my_color: ev.myColor, bot: +ev.bot, is_scratch: false, observing: false});
				// before the board, which may show them
				game().setNames(white, black);
				initBoard();
				game().loadingHistory = true;
				game().lastGame = {...d};
				console.log('Game ID ' + d.id);
				game().bottom = ev.myColor;
				document.title = 'Tak: ' + white + ' vs ' + black;
				startClocks();
				const room = 'priv-' + (ev.myColor === 'white' ? black : white);
				chat().createRoom(room);
				chat().selectRoom(room);
				d.chatRoom = room;
				chat().insertGameSeparator(room, d.id);
				const chime = byId('chime-sound') as HTMLAudioElement;
				chime.currentTime = 0;
				void chime.play();
				break;
			}
			case 'observe': {
				resetGameDataToDefault();
				clearNotationMenu();
				const {white, black} = ev.game;
				const d = data();
				setRules(d, ev.game);
				Object.assign(d, {opponent: '', my_color: 'white', bot: 1, observing: true, is_scratch: false, chatRoom: 'room-' + [white, black].sort().join('-')});
				chat().insertGameSeparator(d.chatRoom!, d.id);
				game().setNames(white, black);
				initBoard();
				game().loadingHistory = true;
				document.title = 'Tak: ' + white + ' vs ' + black;
				game().rematchShown = false;
				startClocks();
				break;
			}
			case 'place':
			case 'spread':
				if(boardSwitch.switching){boardSwitch.pending.push(ev);}
				else{server.processGameMove(ev);}
				break;
			case 'clock':
				game().loadingHistory = false;
				game().clockFromServer(ev.white, ev.black);
				board().syncClocks();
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
					chat().insertTimeMarker(g.chatRoom);
					chatResult(g);
				}
				game().stopClock();
				document.title = 'Play Tak';
				// not if the board has already called the game (PTN Ninja does)
				if(!g.is_game_end){
					// the dialog once the last move has landed
					board().whenAnimated(() => {
						handleGameOverState();
						gameOver();
						// an offer still open ends with the game
						if(game().draw !== 'open'){game().draw = '';}
					});
				}
				game().seekOut = false;
				break;
			case 'abandoned': {
				document.title = 'Play Tak';
				g.result = g.my_color === 'white' ? '1-0' : '0-1';
				const msg = 'Game abandoned by ' + ev.player + '.' + (g.observing ? '' : ' You win!');
				if(!g.is_scratch && g.chatRoom){
					chatResult(g);
					chat().insertTimeMarker(g.chatRoom);
				}
				game().stopClock();
				board().whenAnimated(() => {
					game().gameOverResult = null;
					game().gameOverText = msg;
					showDialog('gameoveralert');
					gameOver();
				});
				break;
			}
			case 'loginPrompt':
				clearInterval(server.timeoutvar);
				server.timeoutvar = setInterval(server.keepalive, PING_MS);
				break;
			case 'welcome':
				// the server replays your own game on login; a watched one must be asked for
				if(g.awaiting_reconnect && g.observing){server.send(commands.observe(g.id));}
				if(tellResent){notifyResent();}
				tellResent = false;
				break;
			case 'message':
				if(ev.text === 'Your game is resumed' && resendLostMove()){
					if(server.loggedin){notifyResent();}
					else{tellResent = true;}
					break;
				}
				notify('info', 'Server says: ' + ev.text);
				break;
			case 'error':
				notify('danger', 'Server says: ' + ev.text);
				break;
			case 'shout':
				chatReceived('global', '', ev.player, ev.text);
				break;
			case 'shoutRoom':
				chatReceived('room', ev.room, ev.player, ev.text);
				break;
			case 'tell':
				chatReceived('priv', ev.player, ev.player, ev.text);
				break;
			case 'told':
				chatReceived('priv', ev.player, server.myname!, ev.text);
				break;
			case 'sudoReply':
				chatReceived('admin', 'admin', '>', ev.text);
				break;
			case 'acceptRematch':
				server.acceptseek(ev.seekId);
				break;
			case 'rematchCreated':
				notify('info', 'Rematch seek created!');
				break;
			case 'online':
				// the server replays a returning player's game before Online, so it has ended
				// shortcut: on Java an Online could arrive between Welcome and the replay; check the game id if that shows up
				if(server.loggedin && g.awaiting_reconnect && !g.observing){server.endAwaitedGame('Your game ended while you were disconnected');}
				break;
			case 'nok':
				// the Observe sent after a reconnect found no such game
				if(g.awaiting_reconnect && g.observing){server.endAwaitedGame('The game you were watching has ended');}
				else{console.error('Unknown message from server: ' + e);}
				break;
			case 'joinedRoom': {
				const id = 'room-' + ev.room;
				chat().createRoom(id);
				chat().selectRoom(id);
				break;
			}
			case 'isMod':
				chat().createRoom('admin-admin');
				break;
			default:
				// the session store handles these
				if(!SESSION_EVENTS.includes(ev.type)){console.error('Unknown message from server: ' + e);}
		}
	},
	messagePlayer(player: string){
		hideDialog('online-players-modal');
		usePanelsStore().chat = true;
		const id = 'priv-' + player;
		chat().createRoom(id);
		chat().selectRoom(id);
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
	send,
	// a seek from the New Game form (src/features/create-game)
	seek(request: SeekRequest){
		// one at a time
		if(game().seekOut){return;}
		server.send(commands.seek(request));
		hideDialog('creategamemodal');
		game().seekOut = true;
	},
	removeseek(){
		server.send(commands.removeSeek());
		hideDialog('creategamemodal');
		game().rematchDisabled = false;
		game().seekOut = false;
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
	// scratch: undo now; online: ask the opponent, take the ask back, or accept theirs
	undo(){
		const g = data();
		if(g.is_scratch){
			undoMove();
			return;
		}
		if(g.observing){return;}
		forgetSentMove();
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
		if(!skipDebounce && useLobbyStore().seeksChangedAt + 800 > Date.now()){return;}
		server.send(commands.accept(id));
		hideDialog('joingame-modal');
		game().seekOut = false;
		game().gameOverButton = false;
	},
	observegame(watch: {id: number; white: string; black: string}){
		const g = data();
		game().gameOverButton = false;
		game().rematchDisabled = false;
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
		unobserve();
		server.send(commands.observe(watch.id));
		server.send(commands.joinRoom([watch.white, watch.black].sort().join('-')));
	},
	rematch(){
		const last = game().lastGame;
		if(!last){
			notify('danger', 'No previous game found for rematch.');
			return;
		}
		const me = server.myname!.toLowerCase();
		// the opponent's own rematch seek, aimed at you, is accepted instead
		const seek = useLobbyStore().seeks.find((s) => s.player.toLowerCase() === last.opponent!.toLowerCase() && s.opponent?.toLowerCase() === me && s.size === Number(last.size));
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
		game().rematchDisabled = true;
		// a rematch is a seek like any other: Remove Seek withdraws it
		game().seekOut = true;
	}
};

// the server moves that waited while the board switched
export function processPendingServerMoves(): void{
	boardSwitch.switching = false;
	while(boardSwitch.pending.length > 0){server.processGameMove(boardSwitch.pending.shift()!);}
}

// after the stores' listeners, as before
export function installServer(): void{
	connection.onEvent((ev, line) => {
		gotReply();
		server.msg(line, ev);
	});
	connection.onClose(() => {
		// no reply can come on a closed socket
		gotReply();
		tellResent = false;
		const g = data();
		if(g.id && !g.is_scratch && !g.is_game_end){
			// locked until the server has the game again (see welcome)
			g.awaiting_reconnect = true;
		}
		else{
			Object.assign(g, {is_scratch: true, observing: false, id: 0});
		}
		document.title = 'Play Tak';
		game().stopClock();
		// the server drops your seek with the connection
		game().seekOut = false;
	});
}
