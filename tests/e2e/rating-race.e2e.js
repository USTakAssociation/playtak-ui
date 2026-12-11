/**
 * The seek list and the watch list look up players' ratings before showing an
 * entry. A seek or game removed while that lookup is still out must not be
 * shown once it returns: it used to stay listed for good, and could not be
 * accepted or watched.
 */

import {test, expect}from '@playwright/test';

let errors;
let socket;
// ratings answers held back until the test lets them through
let held;

test.beforeEach(async({page}) => {
	errors = [];
	held = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.route(/\/v1\/ratings\//, (r) => {held.push(r);});
	await page.routeWebSocket(/.*/, (ws) => {socket = ws;});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => socket).toBeTruthy();
	reply('Welcome alice!');
	await expect.poll(() => page.evaluate(() => server.loggedin)).toBe(true);
	await expect.poll(() => held.length).toBe(1);
	await releaseRatings();
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}
async function releaseRatings(){
	for(const r of held.splice(0)){await r.fulfill({json: {name: 'x', rating: 1500}});}
}

test('a seek removed while its rating loads is not listed', async({page}) => {
	reply('Seek new 3 bob 5 600 10 0 A 0 21 1 0 0 0 0 0 0 0');
	await expect.poll(() => held.length).toBe(1);
	reply('Seek remove 3 bob 5 600 10 0 A 0 21 1 0 0 0 0 0 0 0');
	await page.waitForTimeout(200);
	await releaseRatings();
	await page.waitForTimeout(200);
	expect(await page.evaluate(() => playtakLobby.seeks)).toEqual([]);
	// an empty list shows one "No Player Games Currently Available" row
	await expect(page.locator('#seeklist')).not.toContainText('bob');
});

test('a seek whose rating loads is listed with it', async({page}) => {
	reply('Seek new 3 bob 5 600 10 0 A 0 21 1 0 0 0 0 0 0 0');
	await expect.poll(() => held.length).toBe(1);
	await releaseRatings();
	await expect.poll(() => page.evaluate(() => playtakLobby.seeks.map((s) => [s.id, s.rating]))).toEqual([[3, 1500]]);
});

test('a game removed while its players\' ratings load is not listed', async({page}) => {
	reply('GameList Add 7 bob carol 5 600 10 0 0 21 1 0 0 0 0 0');
	await expect.poll(() => held.length).toBe(1);
	reply('GameList Remove 7 bob carol 5 600 10 0 0 21 1 0 0 0 0 0');
	await page.waitForTimeout(200);
	// the second player's lookup starts only once the first returns
	await releaseRatings();
	await expect.poll(() => held.length).toBe(1);
	await releaseRatings();
	await page.waitForTimeout(200);
	expect(await page.locator('#gamelist .game7').count()).toBe(0);
	expect(await page.locator('#gamecount').textContent()).toBe('0');
});
