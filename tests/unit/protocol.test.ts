import {describe, expect, it}from 'vitest';
import {commands, parse}from '../../src/shared/protocol/protocol.ts';

const rules = {size: 5, time: 600, increment: 30, incrementScales: true, komi: 4, pieces: 21, capstones: 1, unrated: false, tournament: true, triggerMove: 20, timeAmount: 60};

describe('parse', () => {
	// lines as the Go server writes them for protocol 4 (tak-server internal/protocol/legacy tests)
	it.each([
		['OK', {type: 'ok'}],
		['Welcome!', {type: 'ok'}],
		['NOK', {type: 'nok'}],
		['Login or Register', {type: 'loginPrompt'}],
		['Welcome Guest12!', {type: 'welcome', name: 'Guest12'}],
		['Is Mod', {type: 'isMod'}],
		['Authentication failure', {type: 'authenticationFailure'}],
		['Wrong password', {type: 'wrongPassword'}],
		["You're already logged in", {type: 'alreadyLoggedIn'}],
		['Registered bob. Check your email for password', {type: 'registered'}],
		['Registration Error: Username is already taken', {type: 'registrationError', text: 'Registration Error: Username is already taken'}],
		['Reset token sent', {type: 'resetTokenSent'}],
		['Reset Token Error: Username or email address is invalid', {type: 'resetTokenError', text: 'Reset Token Error: Username or email address is invalid'}],
		['Wrong token', {type: 'wrongToken'}],
		['Password changed', {type: 'passwordChanged'}],
		['Password is changed', {type: 'passwordReset'}],
		['Message Your game is resumed', {type: 'message', text: 'Your game is resumed'}],
		['Error:Not your turn', {type: 'error', text: 'Not your turn'}],
		['Online 3', {type: 'online', count: 3}],
		['OnlinePlayers ["alice","bob"]', {type: 'onlinePlayers', players: ['alice', 'bob']}],
		['Seek remove 3 alice 5 600 30 W 0 21 1 0 0 20 60 bob 1', {type: 'seekRemoved', id: 3}],
		['Accept Rematch 9', {type: 'acceptRematch', seekId: 9}],
		['Rematch seek created with ID: 9', {type: 'rematchCreated'}],
		['GameList Remove 12 alice bobby 5 600 30 1 4 21 1 0 1 20 60 1', {type: 'gameListRemove', id: 12}],
		['Game#12 P A1', {type: 'place', gameId: 12, square: 'A1', stone: 'flat'}],
		['Game#12 P C3 W', {type: 'place', gameId: 12, square: 'C3', stone: 'wall'}],
		['Game#12 P E5 C', {type: 'place', gameId: 12, square: 'E5', stone: 'cap'}],
		['Game#12 M A1 A3 1 2', {type: 'spread', gameId: 12, from: 'A1', to: 'A3', drops: [1, 2]}],
		['Game#12 Time 170 200', {type: 'clock', gameId: 12, white: 170000, black: 200000}],
		['Game#12 Timems 170500 -20', {type: 'clock', gameId: 12, white: 170500, black: 0}],
		['Game#12 RequestUndo', {type: 'undoRequested', gameId: 12}],
		['Game#12 RemoveUndo', {type: 'undoRemoved', gameId: 12}],
		['Game#12 Undo', {type: 'undone', gameId: 12}],
		['Game#12 OfferDraw', {type: 'drawOffered', gameId: 12}],
		['Game#12 RemoveDraw', {type: 'drawRemoved', gameId: 12}],
		['Game#12 GivenTime black 30000', {type: 'timeGiven', gameId: 12, to: 'black', ms: 30000}],
		['Game#12 Over R-0', {type: 'gameOver', gameId: 12, result: 'R-0'}],
		['Game#12 Abandoned. alice quit', {type: 'abandoned', gameId: 12, player: 'alice'}],
		['Shout <alice> hello there', {type: 'shout', player: 'alice', text: 'hello there'}],
		['ShoutRoom alice-bob <alice> gg', {type: 'shoutRoom', room: 'alice-bob', player: 'alice', text: 'gg'}],
		['Tell <alice> hi', {type: 'tell', player: 'alice', text: 'hi'}],
		['Told <bob> hi', {type: 'told', player: 'bob', text: 'hi'}],
		['Joined room alice-bob', {type: 'joinedRoom', room: 'alice-bob'}],
		['sudoReply done', {type: 'sudoReply', text: 'done'}],
		['CmdReply done', {type: 'cmdReply', text: 'done'}]
	])('%s', (line, event) => {
		expect(parse(line)).toEqual(event);
	});

	it('reads a game start, with your colour and the opening', () => {
		expect(parse('Game Start 12 alice vs bobby black 5 600 30 1 4 21 1 0 1 20 60 1 1')).toEqual({
			type: 'gameStart', myColor: 'black', bot: true,
			game: {id: 12, white: 'alice', black: 'bobby', ...rules, opening: 'double black stack'}
		});
	});

	it('reads an observed game and a listed game the same way', () => {
		const game = {id: 12, white: 'alice', black: 'bobby', ...rules, opening: 'double black stack'};
		expect(parse('Observe 12 alice bobby 5 600 30 1 4 21 1 0 1 20 60 1')).toEqual({type: 'observe', game});
		expect(parse('GameList Add 12 alice bobby 5 600 30 1 4 21 1 0 1 20 60 1')).toEqual({type: 'gameListAdd', game});
	});

	it('reads seeks, open and aimed at one player', () => {
		expect(parse('Seek new 3 alice 5 600 30 1 W 4 21 1 0 1 20 60 bob 1 1')).toEqual({type: 'seekAdded', seek: {
			id: 3, player: 'alice', color: 'W', opponent: 'bob', bot: true, ...rules, opening: 'double black stack'
		}});
		expect(parse('Seek new 3 alice 5 600 30 0 A 0 21 1 1 0 0 0 0 0 0')).toMatchObject({seek: {
			color: 'A', opponent: null, bot: false, incrementScales: false, unrated: true, tournament: false, opening: 'swap'
		}});
	});

	it('treats an unknown opening code as swap, as the old client did', () => {
		expect(parse('Observe 12 alice bobby 5 600 30 1 4 21 1 0 1 20 60 7')).toMatchObject({game: {opening: 'swap'}});
	});

	it('passes on what it does not know, rather than throwing', () => {
		for(const line of ['Game#12 Show [TPS x5/x5/x5/x5/x5 1 1]', 'Shout no brackets', 'OnlinePlayers [broken', 'Something new']){
			expect(parse(line)).toEqual({type: 'unknown', line});
		}
	});
});

describe('commands', () => {
	// the exact lines the old client sent
	it('builds the lines the old client sent', () => {
		const seek = {...rules, opening: 'double black stack' as const, color: 'W' as const, unrated: true, tournament: false, opponent: 'bob'};
		expect(commands.seek(seek)).toBe('Seek 5 600 30 1 W 4 21 1 1 0 20 60 1 bob');
		expect(commands.seek({...seek, opening: 'swap', opponent: ''})).toBe('Seek 5 600 30 1 W 4 21 1 1 0 20 60 0 ');
		expect(commands.rematch(7, seek)).toBe('Rematch 7 5 600 30 1 W 4 21 1 1 0 20 60 1 bob');
		expect(commands.removeSeek()).toBe('Seek 0 0 0 A 0 0 0 0 0 ');
		expect(commands.guestLogin('abc')).toBe('Login Guest abc');
		expect(commands.move(12, 'M A1 A3 1 2')).toBe('Game#12 M A1 A3 1 2');
		expect(commands.shoutRoom('alice-bob', 'gg')).toBe('ShoutRoom alice-bob gg');
	});
});
