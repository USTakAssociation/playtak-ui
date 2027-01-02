/**
 * Player names survive a rebuild of the board from stored notation. Switching
 * between the 2D and 3D board rebuilds the game from the notation saved in
 * localStorage; that copy used to carry no player names, so a switch before
 * the first move showed "You vs You" for the rest of the game.
 */

import {test, expect}from '@playwright/test';

let errors;
let server;

test.beforeEach(async({page}) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	// no PTN Ninja, analytics or game server: the test plays the server's part
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, (ws) => {server = ws;});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => server).toBeTruthy();
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

// the client reads every message as a Blob, as the real server sends them
const receive = (text) => server.send(Buffer.from(text));
const names = (page) => page.evaluate(() => [document.querySelector('.player__name--white')?.textContent ?? '', document.querySelector('.player__name--black')?.textContent ?? '']);

for(const [what, start] of [
	// Game Start id white vs black yourColor size time inc incScales komi pieces caps unrated tournament trigger amount bot opening
	['your own game', 'Game Start 7 alice vs bob white 5 600 10 0 0 21 1 0 0 0 0 0 0'],
	// Observe id white black size time inc incScales komi pieces caps unrated tournament trigger amount opening
	['a game you watch', 'Observe 7 alice bob 5 600 10 0 0 21 1 0 0 0 0 0']
]){
	test(`switching board before the first move keeps the names in ${what}`, async({page}) => {
		receive(start);
		await expect.poll(() => names(page)).toEqual(['alice', 'bob']);
		await page.evaluate(() => setBoardMode('2d'));
		// the 2D board takes the stored game after a short delay
		await page.waitForTimeout(600);
		expect(await names(page)).toEqual(['alice', 'bob']);
		await page.evaluate(() => setBoardMode('3d'));
		expect(await names(page)).toEqual(['alice', 'bob']);
	});
}
