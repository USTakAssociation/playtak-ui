/**
 * The 2D board, PTN Ninja in an iframe, as the page answers it. A stand-in page plays PTN Ninja: it
 * keeps what the page sends it and posts what PTN Ninja would. The test plays the server's part.
 */

import {test, expect}from '@playwright/test';

let errors;
let socket;
let sent;

// keeps every message the page sends it
const NINJA = '<!DOCTYPE html><script>window.got = []; addEventListener("message", (e) => got.push(e.data));</script>';

test.beforeEach(async({page}) => {
	errors = [];
	sent = [];
	socket = null;
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.route(/^https:\/\/(next\.)?ptn\.ninja\//, (r) => r.fulfill({contentType: 'text/html', body: NINJA}));
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			const line = String(m).trim();
			if(line.startsWith('Login Guest')){reply('Welcome Guest1!');}
			else if(line !== 'PING' && !line.startsWith('Client') && !line.startsWith('Protocol')){sent.push(line);}
		});
	});
	await page.addInitScript(() => {
		if(!localStorage.getItem('playtak.settings')){localStorage.setItem('playtak.settings', JSON.stringify({version: 1, values: {board2D: true}}));}
	});
	await page.goto('/');
	// a 2D page never fetches the 3D board, so has no boardProbe
	await page.waitForFunction(() => typeof server === 'object' && (is2DBoard || typeof boardProbe === 'object'));
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

const ninja = (page) => page.frame({url: /ptn\.ninja/});
// a message from PTN Ninja
const post = (page, action, value) => ninja(page).evaluate(([action, value]) => parent.postMessage({action, value}, '*'), [action, value]);
// what the page has sent PTN Ninja since last asked
const got = (page) => ninja(page).evaluate(() => got.splice(0));

// PTN Ninja counts as loaded once it first sends the game: only then does the page connect
async function loaded(page){
	await expect.poll(() => ninja(page)?.evaluate(() => true)).toBe(true);
	await post(page, 'GAME_STATE', {});
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => sessionStore.landing = false);
}

test('nothing counts until PTN Ninja first sends the game, and no other window counts at all', async({page}) => {
	await expect.poll(() => ninja(page)?.evaluate(() => true)).toBe(true);
	await post(page, 'READY');
	await page.evaluate(() => postMessage({action: 'GAME_STATE', value: {}}, '*'));
	await page.waitForTimeout(300);
	expect(socket).toBe(null);
	await loaded(page);
});

test('its own menu changes the settings', async({page}) => {
	await loaded(page);
	await post(page, 'SET_UI', {animateBoard: false, axisLabels: false, board3D: true});
	await expect.poll(() => page.evaluate(() => ['ninjaAnimations', 'ninjaAxisLabels', 'ninjaBoard3D', 'ninjaHighlightSquares'].map((n) => playtakSettings.get(n))))
		.toEqual([false, false, true, null]);
});

test('a move on it in your game goes to the server, and the board waits for the reply', async({page}) => {
	await loaded(page);
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	reply('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0');
	await expect.poll(() => page.evaluate(() => gameStore.data.id)).toBe(8);
	sent.length = 0;
	await got(page);
	await post(page, 'INSERT_PLY', 'a1');
	await expect.poll(() => sent).toEqual(['Game#8 P A1']);
	expect(await got(page)).toContainEqual({action: 'SET_UI', value: {disableBoard: true}});
	expect(await page.evaluate(() => gameStore.data.move_count)).toBe(1);
});

test('the board opens on your move, and stays shut while you look back or once the game ends', async({page}) => {
	const lock = async() => (await got(page)).filter((m) => m.action === 'SET_UI' && 'disableBoard' in m.value).map((m) => m.value.disableBoard);
	await loaded(page);
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	reply('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0', 'Game#8 Time 600 600');
	await expect.poll(() => page.evaluate(() => gameStore.data.id)).toBe(8);
	await got(page);
	await post(page, 'INSERT_PLY', 'a1');
	await expect.poll(lock).toEqual([true]);
	// bob's reply: your move again
	reply('Game#8 P E5');
	await expect.poll(lock).toEqual([false]);
	await page.evaluate(() => firstMove());
	await expect.poll(lock).toEqual([true]);
	await page.evaluate(() => lastMove());
	await expect.poll(lock).toEqual([false]);
	reply('Game#8 Over 0-1');
	await expect.poll(lock).toEqual([true]);
});

test('a Double Black Stack game writes white\'s first ply as the stack it is', async({page}) => {
	await loaded(page);
	await page.evaluate(() => {
		gameStore.data.is_scratch = true;
		gameStore.data.opening = 'double black stack';
	});
	await post(page, 'INSERT_PLY', 'a1');
	await expect.poll(() => page.evaluate(() => getNotation())).toContain('2a1');
	expect(sent).toEqual([]);
});

test('a 3D board that fails to load leaves the game on the 2D board, still updating, and loads when tried again', async({page}) => {
	await loaded(page);
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	reply('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0');
	await expect.poll(() => page.evaluate(() => gameStore.data.id)).toBe(8);
	// as for a page opened before a deploy removed the chunk
	await page.route(/\/assets\/board-3d-[^/]+\.js$/, (r) => r.fulfill({status: 404}));
	await page.evaluate(() => setBoardMode('3d'));
	await expect(page.locator('#alert-text')).toHaveText(/3D board could not load/);
	expect(await page.evaluate(() => is2DBoard)).toBe(true);
	reply('Game#8 P A1');
	await expect.poll(() => page.evaluate(() => gameStore.data.move_count)).toBe(1);
	await page.unroute(/\/assets\/board-3d-[^/]+\.js$/);
	await page.evaluate(() => setBoardMode('3d'));
	await expect.poll(() => page.evaluate(() => is2DBoard)).toBe(false);
});

test('a PTN Ninja that reloads itself gets the game back', async({page}) => {
	await loaded(page);
	await post(page, 'READY');
	await got(page);
	await post(page, 'READY');
	await expect.poll(async() => (await got(page)).map((m) => m.action)).toEqual(expect.arrayContaining(['SET_CURRENT_PTN', 'LAST']));
});

test('a move lost with the connection is sent again and put back on PTN Ninja\'s board', async({page}) => {
	const START = 'Game Start 7 me vs bob white 5 600 10 0 0 21 1 0 0 0 0 0 0';
	await loaded(page);
	reply(START, 'Game#7 P A1', 'Game#7 P E5', 'Game#7 Timems 600000 600000');
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(2);
	await post(page, 'INSERT_PLY', 'c3');
	await expect.poll(() => sent).toContain('Game#7 P C3');
	await got(page);
	reply(START, 'Game#7 P A1', 'Game#7 P E5', 'Game#7 Timems 590000 600000', 'Message Your game is resumed');
	await expect.poll(() => sent.filter((l) => l === 'Game#7 P C3').length).toBe(2);
	expect(await page.evaluate(() => gameData.move_count)).toBe(3);
	expect((await got(page)).filter((m) => m.action === 'APPEND_PLY').map((m) => m.value)).toEqual(['A1', 'E5', 'C3']);
});
