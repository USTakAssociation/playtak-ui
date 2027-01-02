/**
 * A page opened before a deploy asks for chunks of its own build. Once one fails to load, the page reloads to
 * get the new build: straight away and onto the page it was opening, or, mid-game, once the game ends.
 * The test plays the server and PTN Ninja (the 2D board, so a game needs no WebGL).
 */

import {test, expect}from '@playwright/test';

let socket;
const NINJA = '<!DOCTYPE html><script>addEventListener("message", () => {});</script>';
const RATINGS_CHUNK = /\/assets\/RatingsPage-[^/]+\.js$/;

test.beforeEach(async({page}) => {
	socket = null;
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.route(/^https:\/\/(next\.)?ptn\.ninja\//, (r) => r.fulfill({contentType: 'text/html', body: NINJA}));
	await page.route(/localhost:9998/, (r) => r.fulfill({json: {items: [], total: 0, page: 1, perPage: 100, totalPages: 0}}));
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			if(String(m).startsWith('Login Guest')){ws.send('Welcome Guest1!');}
		});
	});
	await page.addInitScript(() => localStorage.setItem('playtak.settings', JSON.stringify({version: 1, values: {board2D: true}})));
	// the build the page opened with: its ratings chunk is gone from the server, until the page reloads
	let gone = true;
	page.on('request', (r) => {if(r.isNavigationRequest() && r.frame() === page.mainFrame()){gone = false;}});
	await page.route(RATINGS_CHUNK, (r) => (gone ? r.fulfill({status: 404}) : r.fallback()));
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object');
	gone = true;
	// a mark the page loses when it reloads
	await page.evaluate(() => window.sameBuild = true);
});

const reloaded = (page) => page.evaluate(() => window.sameBuild !== true).catch(() => false);

test('a page that fails to load reloads the app, onto that page', async({page}) => {
	await page.evaluate(() => sessionStore.landing = false);
	await page.getByRole('link', {name: 'Ratings', exact: true}).click();
	await expect.poll(() => reloaded(page)).toBe(true);
	await expect(page).toHaveURL(/\/ratings$/);
	await expect(page.locator('.ratings')).toBeVisible();
});

test('mid-game, the reload waits for the game to end', async({page}) => {
	await page.frameLocator('#ninja').locator('body').waitFor({state: 'attached'});
	await page.frame({url: /ptn\.ninja/}).evaluate(() => parent.postMessage({action: 'GAME_STATE', value: {}}, '*'));
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => {
		sessionStore.landing = false;
		sessionStore.guestLogIn();
	});
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	socket.send('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0');
	await expect.poll(() => page.evaluate(() => gameStore.data.id)).toBe(8);
	await page.locator('#playerinfo').click();
	await page.waitForTimeout(1500);
	expect(await reloaded(page)).toBe(false);
	socket.send('Game#8 Over 0-1');
	await expect.poll(() => reloaded(page)).toBe(true);
	await expect(page).toHaveURL(/\/ratings/);
});
