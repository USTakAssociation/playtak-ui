/**
 * Screenshot tests for the 3D board.
 *
 * Reference images were captured from the client as it stood before the
 * modernization (three.js r187, commit 64cd88b), then again once its textures
 * were WebP files at quality 90 (the same look, not the same pixels). They pin down how the board
 * looks so the new build and the ECS board can be checked against them. Each
 * case covers a rendering path: lighting with and without shadows, both
 * piece texture layouts, the hand-built table, the edge letters, every board
 * size, the board settings, a lifted stack, and black's side of the board.
 * Uploaded 3D pieces have no screenshot; tests/e2e/custom-pieces.e2e.js checks them.
 *
 * Update references:  pnpm test:e2e --update-snapshots
 * Compare with slack:  SCREENSHOT_TOLERANCE=0.02 pnpm test:e2e
 */

import {test, expect}from '@playwright/test';

const MIDGAME = '[Size "5"]\n1. a1 e5 2. c3 c2 3. Sd3 Cb3 4. Cd2 b2 5. c3- Sc4 6. d2< e4 7. a2 b4';
const OPENING_6 = '[Size "6"]';

async function openBoard(page, ptn, settings = {}){
	await page.addInitScript((s) => {
		// init scripts also run in the page's iframes, where storage is off limits
		if(window !== window.top){return;}
		for(const [k, v]of Object.entries(s)){localStorage.setItem(k, v);}
	}, settings);
	// keep the run offline: no playtak server, analytics or event feeds
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/?load=' + encodeURIComponent(ptn));
	await page.waitForLoadState('networkidle');
	// shortcut: fixed wait for textures/fonts plus the render loop's 1s idle redraw; replace with a scene-ready flag if it flakes
	await page.waitForTimeout(1500);
}

const cases = [
	['default', MIDGAME, {}],
	['shadows off', MIDGAME, {shadows_enabled: 'false'}],
	['multi-file pieces', MIDGAME, {piece_style_white3: 'white_coral', piece_style_black3: 'black_pietersite'}],
	['table', MIDGAME, {show_table: 'true'}],
	['6x6 opening', OPENING_6, {}],
	// every board size, each ending on a white move so the last-move ring is white
	['3x3', '[Size "3"]\n1. a1 c3 2. b2 Cb3 3. Sa2', {}],
	['4x4', '[Size "4"]\n1. a1 d4 2. b2 c3 3. Sb3 Cc2 4. a2', {}],
	['7x7', '[Size "7"]\n1. a1 g7 2. d4 Cd5 3. Se4 c4 4. Cc3', {}],
	['8x8', '[Size "8"]\n1. a1 h8 2. d4 Ce5 3. Sd5 c4 4. Cf4', {}],
	['double black stack', '[Size "5"]\n[Opening "double black stack"]\n1. 2a1', {}],
	['last move hidden', MIDGAME, {show_last_move_highlight: 'false'}],
	['square walls', MIDGAME, {diagonal_walls: 'false'}],
	['bigger pieces', MIDGAME, {piece_size: '70'}],
	['letters hidden', MIDGAME, {hideBorderText: 'true'}],
	['border and letters recolored', MIDGAME, {borderColor: '#2244aa', letterColor: '#ffdd00'}],
	['no overlay', MIDGAME, {boardOverlayId: 'none'}],
	['dark theme', MIDGAME, {theme: 'dark-theme'}],
	['own background', MIDGAME, {clearcolor: '#336655'}]
];

for(const [name, ptn, settings]of cases){
	test(name, async({page}) => {
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.stack || e.message));
		await openBoard(page, ptn, settings);
		expect(errors).toEqual([]);
		await expect(page).toHaveScreenshot(name.replace(/\W+/g, '-') + '.png');
	});
}

// the image the overlay is drawn from, and the part of it the board shows
const overlay = (page) => page.evaluate(() => {
	const map = boardProbe.three.overlay.material.map;
	return {src: map.image.src, repeat: [map.repeat.x, map.repeat.y]};
});
// a 1 by 1 PNG, standing in for a player's own overlay
const UPLOADED = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

test('a built-in overlay comes as one image per board size, each shown whole', async({page}) => {
	await openBoard(page, MIDGAME);
	expect(await overlay(page)).toEqual({src: expect.stringMatching(/\/images\/board\/overlays\/board_overlay_aaron_181a19_5\.webp$/), repeat: [1, 1]});
	await openBoard(page, OPENING_6);
	expect((await overlay(page)).src).toMatch(/board_overlay_aaron_181a19_6\.webp$/);
});

test('an uploaded overlay is one image for every size, each showing its part', async({page}) => {
	await openBoard(page, MIDGAME, {boardOverlay: UPLOADED});
	expect(await overlay(page)).toEqual({src: UPLOADED, repeat: [0.3333, 0.2778]});
});

test('a stack lifted and part dropped', async({page}) => {
	await openBoard(page, MIDGAME);
	// white to move; c2 holds a black flat, a white flat and white's cap
	expect(await page.evaluate(() => boardProbe.stack('c2').map((p) => p.white))).toEqual([false, true, true]);
	for(const name of ['c2', 'c1']){
		const {x, y} = await page.evaluate((n) => boardProbe.toScreen(boardProbe.square(n).position), name);
		await page.mouse.click(x, y);
		await page.evaluate(() => boardProbe.whenIdle());
	}
	expect(await page.evaluate(() => [boardProbe.lifted(), boardProbe.stack('c1').length])).toEqual([2, 1]);
	await page.mouse.move(640, 790);
	await page.waitForTimeout(1500);
	await expect(page).toHaveScreenshot('lifted-stack.png');
});

test('black\'s view of their own game', async({page}) => {
	let socket;
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			if(String(m).startsWith('Login Guest')){ws.send('Welcome Guest1!');}
		});
	});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => playtakSession.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	for(const line of ['Game Start 8 bob vs Guest1 black 5 600 20 0 0 21 1 0 0 0 0 0 0', 'Game#8 P E5', 'Game#8 P A1', 'Game#8 P C3']){socket.send(line);}
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(3);
	await page.evaluate(() => boardProbe.whenIdle());
	await page.mouse.move(640, 790);
	await page.waitForTimeout(1500);
	// the clocks run, and the login alert comes and goes
	await expect(page).toHaveScreenshot('black-view.png', {mask: [page.locator('.player1-time, .player2-time, #alert')]});
});
