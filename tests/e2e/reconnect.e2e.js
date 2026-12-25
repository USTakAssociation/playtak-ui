/**
 * A game in progress, your own or one you watch, stays on screen and locked
 * while the connection is down: no stone can be placed until the server has the
 * game again. After logging back in, a watched game is observed again and your
 * own game comes back through the server's replay. If the game ended meanwhile,
 * the board is freed and the player is told. A dropped connection logs back in by itself.
 * A move the server never got is sent again once the game is back, and the player told.
 *
 * The test plays the server's part, in the Go and Java servers' order: a
 * returning player's game is replayed before the Online count.
 */

import {test, expect}from '@playwright/test';

let errors;
let socket;
let sent;
// what the fake server answers to each line the client sends: (line, reply) => void
let respond;

test.beforeEach(async({page}) => {
	errors = [];
	sent = [];
	respond = () => {};
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			const line = String(m).trim();
			sent.push(line);
			respond(line, reply);
		});
	});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => sessionStore.landing = false);
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

const GAME_START = 'Game Start 7 me vs bob white 5 600 10 0 0 21 1 0 0 0 0 0 0';
const OBSERVE = 'Observe 7 alice bob 5 600 10 0 0 21 1 0 0 0 0 0';
const MOVES = ['Game#7 P A1', 'Game#7 P E5', 'Game#7 P B2'];

async function clickSquare(page, file, rank){
	const point = await page.evaluate((name) => boardProbe.toScreen(boardProbe.square(name).position), String.fromCharCode(97 + file) + (rank + 1));
	await page.mouse.click(point.x, point.y);
	// placements finish on mouseup and animate; give them a moment
	await page.waitForTimeout(300);
}

const game = (page) => page.evaluate(() => ({id: gameData.id, observing: gameData.observing, scratch: gameData.is_scratch, moves: gameData.move_count}));
const alertText = (page) => page.locator('#alert-text').textContent();

test('a watched game stays locked while disconnected, and is observed again after login', async({page}) => {
	reply(OBSERVE, ...MOVES);
	await expect.poll(() => game(page)).toMatchObject({id: 7, observing: true, moves: 3});

	socket.close();
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);
	await clickSquare(page, 2, 2);
	expect(await game(page)).toEqual({id: 7, observing: true, scratch: false, moves: 3});

	respond = (line) => {
		if(line.startsWith('Login Guest')){reply('Welcome Guest1!', 'Online 2');}
		if(line === 'Observe 7'){reply(OBSERVE, ...MOVES, 'Game#7 P C3');}
	};
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => sent).toContain('Observe 7');
	await expect.poll(() => game(page)).toEqual({id: 7, observing: true, scratch: false, moves: 4});
});

test('a watched game that ended while disconnected frees the board and says so', async({page}) => {
	reply(OBSERVE, ...MOVES);
	await expect.poll(() => game(page)).toMatchObject({observing: true, moves: 3});
	socket.close();
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);

	respond = (line) => {
		if(line.startsWith('Login Guest')){reply('Welcome Guest1!', 'Online 2');}
		if(line === 'Observe 7'){reply('NOK');}
	};
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => alertText(page)).toBe('The game you were watching has ended');
	expect(await game(page)).toMatchObject({observing: false, scratch: true});
	await clickSquare(page, 2, 2);
	expect((await game(page)).moves).toBe(4);
});

test('your own game stays locked while disconnected, and comes back with the server replay', async({page}) => {
	reply(GAME_START, 'Game#7 Timems 600000 600000');
	await expect.poll(() => game(page)).toMatchObject({id: 7, observing: false, scratch: false, moves: 0});

	socket.close();
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);
	await clickSquare(page, 2, 2);
	expect(await game(page)).toEqual({id: 7, observing: false, scratch: false, moves: 0});

	// a returning guest's game is replayed before the Welcome
	respond = (line) => {
		if(line.startsWith('Login Guest')){reply(GAME_START, 'Game#7 Timems 600000 600000', 'Message Your game is resumed', 'Welcome me!', 'Online 2');}
	};
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('me');
	// the board is rebuilt from the replay; a click before that is done is lost, so try until it takes
	await expect(async() => {
		await clickSquare(page, 2, 2);
		expect(await game(page)).toMatchObject({id: 7, scratch: false, moves: 1});
	}).toPass();
	expect(sent).toContain('Game#7 P C3');
});

test('your own game comes back by itself after the connection drops: logged back in, and the replay', async({page}) => {
	respond = (line) => {
		if(line.startsWith('Login Guest')){reply('Welcome me!', 'Online 2');}
	};
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('me');
	reply(GAME_START, 'Game#7 Timems 600000 600000');
	await expect.poll(() => game(page)).toMatchObject({id: 7, scratch: false, moves: 0});

	const first = socket;
	respond = (line) => {
		if(line.startsWith('Login Guest')){reply(GAME_START, 'Game#7 Timems 600000 600000', 'Message Your game is resumed', 'Welcome me!', 'Online 2');}
	};
	first.close();
	await expect.poll(() => socket, {timeout: 8000}).not.toBe(first);
	reply('Login or Register');
	await expect.poll(() => sent.filter((l) => l.startsWith('Login Guest')).length).toBe(2);
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('me');
	await expect(async() => {
		await clickSquare(page, 2, 2);
		expect(await game(page)).toMatchObject({id: 7, scratch: false, moves: 1});
	}).toPass();
	expect(sent).toContain('Game#7 P C3');
});

test('your own game that ended while disconnected frees the board and says so', async({page}) => {
	reply(GAME_START, 'Game#7 Timems 600000 600000');
	await expect.poll(() => game(page)).toMatchObject({id: 7, scratch: false});
	socket.close();
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);

	respond = (line) => {
		if(line.startsWith('Login Guest')){reply('Welcome me!', 'Online 2');}
	};
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => alertText(page)).toBe('Your game ended while you were disconnected');
	expect(await game(page)).toMatchObject({scratch: true});
	// as above: a click while the scratch board is being set up is lost
	await expect(async() => {
		await clickSquare(page, 2, 2);
		expect((await game(page)).moves).toBe(1);
	}).toPass();
});

// logged in and playing, C3 played into a connection that then drops; the server replays `replayed`
async function playC3AndDrop(page, {replayed = [], beforeDrop = async() => {}} = {}){
	respond = (line) => {
		if(line.startsWith('Login Guest')){reply('Welcome me!', 'Online 2');}
	};
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('me');
	reply(GAME_START, 'Game#7 P A1', 'Game#7 P E5', 'Game#7 Timems 600000 600000');
	await expect.poll(() => game(page)).toMatchObject({id: 7, moves: 2});
	await expect(async() => {
		await clickSquare(page, 2, 2);
		expect(await game(page)).toMatchObject({moves: 3});
	}).toPass();
	expect(c3s()).toBe(1);
	await beforeDrop();

	const first = socket;
	respond = (line) => {
		if(line.startsWith('Login Guest')){
			reply(GAME_START, 'Game#7 P A1', 'Game#7 P E5', ...replayed, 'Game#7 Timems 590000 600000', 'Message Your game is resumed', 'Welcome me!', 'Online 2');
		}
	};
	first.close();
	await expect.poll(() => socket, {timeout: 8000}).not.toBe(first);
	reply('Login or Register');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('me');
}
const c3s = () => sent.filter((l) => l === 'Game#7 P C3').length;
const RESENT = 'Your last move hadn\'t reached the server, so it was sent again.';

test('a move lost with the connection is sent again, put back on the board, and the player told', async({page}) => {
	await playC3AndDrop(page);
	await expect.poll(c3s).toBe(2);
	await expect.poll(() => game(page)).toEqual({id: 7, observing: false, scratch: false, moves: 3});
	await expect.poll(() => alertText(page)).toBe(RESENT);
	// and the game goes on
	reply('Game#7 P D4', 'Game#7 Timems 590000 590000');
	await expect.poll(() => game(page)).toMatchObject({moves: 4});
	expect(await page.evaluate(() => gameStore.plies.map((p) => p.text))).toEqual(['a1', 'e5', 'c3', 'd4']);
});

test('a move the server did get is not sent again, answered or not', async({page}) => {
	await playC3AndDrop(page, {replayed: ['Game#7 P C3', 'Game#7 P D4']});
	await expect.poll(() => game(page)).toMatchObject({moves: 4});
	await page.waitForTimeout(500);
	expect(c3s()).toBe(1);
	expect(await alertText(page)).toBe('You\'re logged in, me!');
});

test('a move that was taken back is not sent again', async({page}) => {
	await playC3AndDrop(page, {beforeDrop: async() => {
		await page.evaluate(() => {
			gameStore.undo = 'open';
			server.undo();
		});
		reply('Game#7 Undo');
		await expect.poll(() => game(page)).toMatchObject({moves: 2});
	}});
	await expect.poll(() => game(page)).toMatchObject({moves: 2});
	await page.waitForTimeout(500);
	expect(c3s()).toBe(1);
});
