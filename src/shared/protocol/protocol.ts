/**
 * Today's PlayTak text protocol (version 4), in one place: `parse` turns a line
 * from the server into a typed event, and `commands` builds the lines the client
 * sends. Nothing here touches the DOM, the board or the socket, so the JSON
 * protocol can replace this module without the rest of the client noticing.
 */

import type {Color, Opening} from '../../features/game/tak-game.ts';

/** The rules and clock of a game or seek, as the server describes them. */
export interface GameRules {
	size: number;
	/** seconds on each clock at the start */
	time: number;
	/** seconds added per move */
	increment: number;
	incrementScales: boolean;
	/** in half flats: 4 means a komi of 2 */
	komi: number;
	pieces: number;
	capstones: number;
	unrated: boolean;
	tournament: boolean;
	/** extra time is added at this move number, 0 for none */
	triggerMove: number;
	/** seconds of extra time */
	timeAmount: number;
	opening: Opening;
}

/** A game in progress, as listed for watching or observed. */
export interface GameInfo extends GameRules {
	id: number;
	white: string;
	black: string;
}

export interface Seek extends GameRules {
	id: number;
	player: string;
	/** the colour the seeker plays: W, B or A for either */
	color: 'W' | 'B' | 'A';
	/** the only player who may accept it, or null for anyone */
	opponent: string | null;
	bot: boolean;
}

export type Stone = 'flat' | 'wall' | 'cap';

export type ServerEvent =
	// "OK" and "Welcome!" acknowledge a command and carry nothing
	| {type: 'ok'}
	// a command was refused; after a move, an `error` follows with the reason
	| {type: 'nok'}
	| {type: 'loginPrompt'}
	| {type: 'welcome'; name: string}
	| {type: 'isMod'}
	| {type: 'authenticationFailure'}
	| {type: 'wrongPassword'}
	| {type: 'alreadyLoggedIn'}
	| {type: 'registered'}
	| {type: 'registrationError'; text: string}
	| {type: 'resetTokenSent'}
	| {type: 'resetTokenError'; text: string}
	| {type: 'wrongToken'}
	/** after ChangePassword */
	| {type: 'passwordChanged'}
	/** after ResetPassword */
	| {type: 'passwordReset'}
	| {type: 'message'; text: string}
	| {type: 'error'; text: string}
	| {type: 'online'; count: number}
	| {type: 'onlinePlayers'; players: string[]}
	| {type: 'seekAdded'; seek: Seek}
	| {type: 'seekRemoved'; id: number}
	| {type: 'rematchCreated'}
	/** the opponent already has a rematch seek waiting: accept it */
	| {type: 'acceptRematch'; seekId: number}
	| {type: 'gameListAdd'; game: GameInfo}
	| {type: 'gameListRemove'; id: number}
	| {type: 'gameStart'; game: GameInfo; myColor: Color; bot: boolean}
	| {type: 'observe'; game: GameInfo}
	| {type: 'place'; gameId: number; square: string; stone: Stone}
	| {type: 'spread'; gameId: number; from: string; to: string; drops: number[]}
	/** remaining time in milliseconds */
	| {type: 'clock'; gameId: number; white: number; black: number}
	| {type: 'undoRequested'; gameId: number}
	| {type: 'undoRemoved'; gameId: number}
	| {type: 'undone'; gameId: number}
	| {type: 'drawOffered'; gameId: number}
	| {type: 'drawRemoved'; gameId: number}
	| {type: 'timeGiven'; gameId: number; to: Color; ms: number}
	| {type: 'gameOver'; gameId: number; result: string}
	| {type: 'abandoned'; gameId: number; player: string}
	| {type: 'shout'; player: string; text: string}
	| {type: 'shoutRoom'; room: string; player: string; text: string}
	/** a private message to you */
	| {type: 'tell'; player: string; text: string}
	/** the echo of a private message you sent */
	| {type: 'told'; player: string; text: string}
	| {type: 'joinedRoom'; room: string}
	| {type: 'cmdReply'; text: string}
	| {type: 'sudoReply'; text: string}
	| {type: 'unknown'; line: string};

const OPENINGS: Opening[] = ['swap', 'double black stack'];
const openingName = (code: string | undefined): Opening => OPENINGS[Number(code)] ?? 'swap';
const openingCode = (name: Opening) => Math.max(OPENINGS.indexOf(name), 0);
const flag = (b: boolean) => (b ? 1 : 0);
// a missing field (an older protocol, or a short line) reads as 0, as the old client's +(x || 0) did
const num = (s: string | undefined) => Number(s ?? 0) || 0;

// size time increment incrementScales komi pieces capstones unrated tournament triggerMove timeAmount, from `at`
function rules(f: string[], at: number, opening: string | undefined): GameRules {
	return {
		size: num(f[at]),
		time: num(f[at + 1]),
		increment: num(f[at + 2]),
		incrementScales: f[at + 3] === '1',
		komi: num(f[at + 4]),
		pieces: num(f[at + 5]),
		capstones: num(f[at + 6]),
		unrated: f[at + 7] === '1',
		tournament: f[at + 8] === '1',
		triggerMove: num(f[at + 9]),
		timeAmount: num(f[at + 10]),
		opening: openingName(opening)
	};
}

// id white black size ... timeAmount opening: GameList Add/Remove and Observe
function gameInfo(f: string[]): GameInfo {
	return {id: num(f[0]), white: f[1], black: f[2], ...rules(f, 3, f[14])};
}

const STONES: Record<string, Stone> = {W: 'wall', C: 'cap'};

function gameEvent(line: string): ServerEvent {
	const f = line.split(' ');
	const gameId = num(f[0].slice('Game#'.length));
	switch(f[1]){
		case 'P': return {type: 'place', gameId, square: f[2], stone: STONES[f[3]] ?? 'flat'};
		case 'M': return {type: 'spread', gameId, from: f[2], to: f[3], drops: f.slice(4).map(Number)};
		// "Time" is in seconds (protocol 0), "Timems" in milliseconds; a clock below zero shows 0
		case 'Time': return {type: 'clock', gameId, white: Math.max(num(f[2]), 0) * 1000, black: Math.max(num(f[3]), 0) * 1000};
		case 'Timems': return {type: 'clock', gameId, white: Math.max(num(f[2]), 0), black: Math.max(num(f[3]), 0)};
		case 'RequestUndo': return {type: 'undoRequested', gameId};
		case 'RemoveUndo': return {type: 'undoRemoved', gameId};
		case 'Undo': return {type: 'undone', gameId};
		case 'OfferDraw': return {type: 'drawOffered', gameId};
		case 'RemoveDraw': return {type: 'drawRemoved', gameId};
		case 'GivenTime': return {type: 'timeGiven', gameId, to: f[2] as Color, ms: num(f[3])};
		case 'Over': return {type: 'gameOver', gameId, result: f[2]};
		// Game#1 Abandoned. alice quit
		case 'Abandoned.': return {type: 'abandoned', gameId, player: f[2]};
	}
	return {type: 'unknown', line};
}

// "Name <player> text" chat lines
function chat(line: string, pattern: RegExp): string[] | null {
	return pattern.exec(line)?.slice(1) ?? null;
}

/** One line from the server, without its line break, as an event. */
export function parse(line: string): ServerEvent {
	const after = (prefix: string) => line.slice(prefix.length);
	const f = line.split(' ');

	// "Welcome!" (no name) is the greeting before login; "Welcome alice!" is a login
	if(line.startsWith('OK') || line.startsWith('Welcome!')){return {type: 'ok'};}
	if(line === 'NOK'){return {type: 'nok'};}
	if(line.startsWith('Game Start')){
		// Game Start id white vs black myColor size time increment incrementScales komi pieces caps unrated tournament trigger amount bot opening
		return {type: 'gameStart', game: {id: num(f[2]), white: f[3], black: f[5], ...rules(f, 7, f[19])}, myColor: f[6] as Color, bot: f[18] === '1'};
	}
	if(line.startsWith('Observe ')){return {type: 'observe', game: gameInfo(f.slice(1))};}
	if(line.startsWith('GameList Add ')){return {type: 'gameListAdd', game: gameInfo(f.slice(2))};}
	if(line.startsWith('GameList Remove ')){return {type: 'gameListRemove', id: num(f[2])};}
	if(line.startsWith('Game#')){return gameEvent(line);}
	if(line.startsWith('Login or Register')){return {type: 'loginPrompt'};}
	if(line.startsWith('Registered')){return {type: 'registered'};}
	if(line.startsWith('Registration Error: ')){return {type: 'registrationError', text: line};}
	if(line.startsWith('Reset Token Error:')){return {type: 'resetTokenError', text: line};}
	if(line.startsWith('Authentication failure')){return {type: 'authenticationFailure'};}
	if(line.startsWith('Wrong password')){return {type: 'wrongPassword'};}
	if(line.startsWith("You're already logged in")){return {type: 'alreadyLoggedIn'};}
	if(line.startsWith('Welcome ')){return {type: 'welcome', name: after('Welcome ').split('!')[0]};}
	if(line.startsWith('Password changed')){return {type: 'passwordChanged'};}
	if(line.startsWith('Message')){return {type: 'message', text: after('Message ')};}
	if(line.startsWith('Error')){return {type: 'error', text: line.split('Error:')[1] ?? ''};}
	if(line.startsWith('Shout ')){
		const m = chat(line, /^Shout <([^\s]*)> (.*)/);
		if(m){return {type: 'shout', player: m[0], text: m[1]};}
	}
	if(line.startsWith('ShoutRoom')){
		const m = chat(line, /^ShoutRoom ([^\s]*) <([^\s]*)> (.*)/);
		if(m){return {type: 'shoutRoom', room: m[0], player: m[1], text: m[2]};}
	}
	if(line.startsWith('Tell')){
		const m = chat(line, /^Tell <([^\s]*)> (.*)/);
		if(m){return {type: 'tell', player: m[0], text: m[1]};}
	}
	if(line.startsWith('Told')){
		const m = chat(line, /^Told <([^\s]*)> (.*)/);
		if(m){return {type: 'told', player: m[0], text: m[1]};}
	}
	if(line.startsWith('CmdReply')){return {type: 'cmdReply', text: after('CmdReply ')};}
	if(line.startsWith('sudoReply')){return {type: 'sudoReply', text: after('sudoReply ')};}
	if(line.startsWith('Seek new')){
		// Seek new id player size time increment incrementScales color komi pieces caps unrated tournament trigger amount opponent bot opening
		const opponent = f[16];
		return {type: 'seekAdded', seek: {
			id: num(f[2]),
			player: f[3],
			...rules([f[4], f[5], f[6], f[7], ...f.slice(9, 16)], 0, f[18]),
			color: f[8] as Seek['color'],
			// the server writes "0" for an open seek; no name starts with a digit
			opponent: !opponent || opponent === '0' ? null : opponent,
			bot: f[17] === '1'
		}};
	}
	if(line.startsWith('Seek remove')){return {type: 'seekRemoved', id: num(f[2])};}
	if(line.startsWith('Accept Rematch')){return {type: 'acceptRematch', seekId: num(f[2])};}
	// "Rematch seek created with ID: 9"
	if(line.startsWith('Rematch')){return {type: 'rematchCreated'};}
	if(line.startsWith('Online ')){return {type: 'online', count: num(f[1])};}
	if(line.startsWith('OnlinePlayers ')){
		try{
			return {type: 'onlinePlayers', players: JSON.parse(after('OnlinePlayers '))};
		}
		catch{
			return {type: 'unknown', line};
		}
	}
	if(line.startsWith('Reset token sent')){return {type: 'resetTokenSent'};}
	if(line.startsWith('Wrong token')){return {type: 'wrongToken'};}
	if(line.startsWith('Password is changed')){return {type: 'passwordReset'};}
	if(line.startsWith('Joined room ')){return {type: 'joinedRoom', room: f[2]};}
	if(line.startsWith('Is Mod')){return {type: 'isMod'};}
	return {type: 'unknown', line};
}

/** A move in the server's own notation: "P A1 C" or "M A1 A3 2 1". */
export type ServerMove = string;

export interface SeekRequest extends Omit<GameRules, 'unrated' | 'tournament'> {
	color: 'W' | 'B' | 'A';
	unrated: boolean;
	tournament: boolean;
	/** empty for an open seek */
	opponent: string;
}

/** The lines the client sends, without the line break. */
export const commands = {
	client: (name: string) => `Client ${name}`,
	protocol: (version: number) => `Protocol ${version}`,
	login: (name: string, password: string) => `Login ${name} ${password}`,
	guestLogin: (token: string) => `Login Guest ${token}`,
	register: (name: string, email: string) => `Register ${name} ${email}`,
	changePassword: (current: string, next: string) => `ChangePassword ${current} ${next}`,
	sendResetToken: (name: string, email: string) => `SendResetToken ${name} ${email}`,
	resetPassword: (name: string, token: string, password: string) => `ResetPassword ${name} ${token} ${password}`,
	ping: () => 'PING',
	// protocol 4: the opening code goes before the opponent
	seek: (s: SeekRequest) =>
		`Seek ${s.size} ${s.time} ${s.increment} ${flag(s.incrementScales)} ${s.color} ${s.komi} ${s.pieces} ${s.capstones} ${flag(s.unrated)} ${flag(s.tournament)} ${s.triggerMove} ${s.timeAmount} ${openingCode(s.opening)} ${s.opponent}`,
	// a seek of size 0 withdraws yours
	removeSeek: () => 'Seek 0 0 0 A 0 0 0 0 0 ',
	accept: (seekId: number) => `Accept ${seekId}`,
	rematch: (gameId: number, s: SeekRequest) =>
		`Rematch ${gameId} ${s.size} ${s.time} ${s.increment} ${flag(s.incrementScales)} ${s.color} ${s.komi} ${s.pieces} ${s.capstones} ${flag(s.unrated)} ${flag(s.tournament)} ${s.triggerMove} ${s.timeAmount} ${openingCode(s.opening)} ${s.opponent}`,
	observe: (gameId: number) => `Observe ${gameId}`,
	unobserve: (gameId: number) => `Unobserve ${gameId}`,
	move: (gameId: number, move: ServerMove) => `Game#${gameId} ${move}`,
	offerDraw: (gameId: number) => `Game#${gameId} OfferDraw`,
	removeDraw: (gameId: number) => `Game#${gameId} RemoveDraw`,
	requestUndo: (gameId: number) => `Game#${gameId} RequestUndo`,
	removeUndo: (gameId: number) => `Game#${gameId} RemoveUndo`,
	resign: (gameId: number) => `Game#${gameId} Resign`,
	giveTime: (gameId: number) => `Game#${gameId} GiveTime`,
	shout: (text: string) => `Shout ${text}`,
	shoutRoom: (room: string, text: string) => `ShoutRoom ${room} ${text}`,
	tell: (player: string, text: string) => `Tell ${player} ${text}`,
	joinRoom: (room: string) => `JoinRoom ${room}`,
	leaveRoom: (room: string) => `LeaveRoom ${room}`
};
