/**
 * The header: your name and rating once logged in, sound on and off, settings, logging in and out,
 * the menu that folds away on narrow screens, and its links to the dialogs and the events.
 *
 * The test plays the server's part.
 */

import {test, expect}from '@playwright/test';

let errors;
let socket;
let sent;

async function load(page, {storage = {}, width = 1280} = {}){
	errors = [];
	sent = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.setViewportSize({width, height: 720});
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.route(/^http:\/\/localhost:\d+\/events$/, (r) => r.fulfill({json: {categories: [], data: []}}));
	// the local API; 3004 was the old Node API's port, which the build these tests were recorded on called
	await page.route(/^http:\/\/localhost:(3004|9998)\/v1\/ratings\/(\w+)$/, (r) => r.fulfill({json: {name: 'bob', rating: 1612.7}}));
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {sent.push(String(m).trim());});
	});
	if(Object.keys(storage).length){
		await page.addInitScript((s) => {
			if(window !== top || sessionStorage.getItem('seeded')){return;}
			for(const [k, v] of Object.entries(s)){localStorage.setItem(k, v);}
			sessionStorage.setItem('seeded', '1');
		}, storage);
	}
	await page.goto('/');
	// a 2D page never fetches the 3D board, so has no boardProbe
	await page.waitForFunction(() => typeof server === 'object' && (is2DBoard || typeof boardProbe === 'object'));
	await expect.poll(() => socket).toBeTruthy();
}

test.afterEach(() => {
	expect(errors).toEqual([]);
});

function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

const PARTS = ['playerinfo', 'soundon', 'soundoff', 'login-button', 'logout-button', 'mobile-open', 'mobile-close', 'menu-wrapper', 'ratings-link', 'onlineplayers'];
async function showing(page){
	const out = [];
	for(const id of PARTS){
		if(await page.locator(`#${id}`).isVisible()){out.push(id);}
	}
	return out;
}
const header = (page) => page.locator('#header');
const player = (page) => page.locator('#playerinfo').evaluate((a) => [a.textContent.replace(/\s+/g, ' ').trim(), a.getAttribute('href')]);
// off every control and the landing page, so no hover look or tooltip is in the picture
async function shot(page, name){
	await page.mouse.move(640, 700);
	await expect(page.locator('.tooltip')).toHaveCount(0);
	await expect(header(page)).toHaveScreenshot(name);
}
async function toBoard(page){
	await page.evaluate(() => sessionStore.landing = false);
}

test('logged out: the log-in button, no name, no log-out', async({page}) => {
	await load(page, {width: 1400});
	reply('Login or Register');
	await expect.poll(() => showing(page)).toEqual(['soundon', 'login-button', 'menu-wrapper', 'ratings-link']);
	await toBoard(page);
	await shot(page, 'logged-out.png');
});

test('logged in: the name and rating, linked to the rating list, and log-out', async({page}) => {
	await load(page, {width: 1400});
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => player(page)).toEqual(['bob (1612)', '/ratings#bob']);
	expect(await showing(page)).toEqual(['playerinfo', 'soundon', 'logout-button', 'menu-wrapper', 'onlineplayers']);
	await toBoard(page);
	await shot(page, 'logged-in.png');
});

test('a guest: the name, no rating, the rating list itself', async({page}) => {
	await load(page, {width: 1400});
	reply('Login or Register', 'Welcome Guest12!');
	await expect.poll(() => player(page)).toEqual(['Guest12 (ratings)', '/ratings']);
});

test('the connection lost: logged out, and the online players hidden until the server lists them', async({page}) => {
	await load(page, {width: 1400});
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => player(page)).toEqual(['bob (1612)', '/ratings#bob']);
	socket.close();
	await expect.poll(() => showing(page)).toEqual(['soundon', 'login-button', 'menu-wrapper', 'ratings-link']);
	// the last rating stays behind the hidden name
	expect(await player(page)).toEqual(['(1612)', '/ratings']);
});

test('the online players show once the server lists them, logged in', async({page}) => {
	await load(page, {width: 1400});
	socket.close();
	await expect.poll(() => showing(page)).not.toContain('onlineplayers');
	await page.evaluate(() => server.connect());
	await expect.poll(() => socket.readyState ?? 1).toBe(1);
	reply('OnlinePlayers ["alice","bob"]');
	// listed, but there only logged in
	await page.waitForTimeout(200);
	expect(await showing(page)).not.toContain('onlineplayers');
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => showing(page)).toContain('onlineplayers');
	await expect(page.locator('#onlineplayersbadge')).toHaveText('2');
});

test('sound off and on, kept for the next visit', async({page}) => {
	await load(page, {width: 1400});
	// the landing page covers the header
	await toBoard(page);
	await page.locator('#soundon').click();
	expect(await showing(page)).toContain('soundoff');
	expect(await showing(page)).not.toContain('soundon');
	expect(await page.evaluate(() => ['move-sound', 'chime-sound', 'hurry-sound'].map((id) => document.getElementById(id).muted))).toEqual([true, true, true]);
	await page.reload();
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => showing(page)).toContain('soundoff');
	expect(await page.evaluate(() => document.getElementById('move-sound').muted)).toBe(true);
	await toBoard(page);
	await page.locator('#soundoff').click();
	expect(await showing(page)).toContain('soundon');
	expect(await page.evaluate(() => document.getElementById('move-sound').muted)).toBe(false);
});

test('after the first tap the move sound plays through Web Audio, not the audio element', async({page}) => {
	await load(page, {width: 1400});
	await toBoard(page);
	// a tap lets the page start audio
	await page.mouse.click(5, 300);
	// restarting the element costs an iPhone a long frame, and the sound starts just before a move lands
	await expect.poll(() => page.evaluate(() => {
		const element = document.getElementById('move-sound');
		let used = false;
		element.play = () => {
			used = true;
			return Promise.resolve();
		};
		playMoveSound();
		delete element.play;
		return used;
	})).toBe(false);
});

test('log in and log out both show the landing page, logged out', async({page}) => {
	await load(page, {width: 1400});
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => showing(page)).toContain('logout-button');
	await expect(page.locator('#landing')).toBeHidden();
	await page.locator('#logout-button').click();
	await expect(page.locator('#landing')).toBeVisible();
	expect(await page.evaluate(() => localStorage.isLoggedIn)).toBeUndefined();
	await toBoard(page);
	await page.locator('#login-button').click();
	await expect(page.locator('#landing')).toBeVisible();
});

test('the settings button opens the settings', async({page}) => {
	await load(page, {width: 1400});
	await toBoard(page);
	await page.locator('#header .app-header__actions button:has(svg#icon)').click();
	await expect(page.locator('#settings-drawer')).toBeVisible();
});

for(const [label, dialog] of [['New Game', 'creategamemodal'], ['Join Game', 'joingame-modal'], ['Watch', 'watchgame-modal'], ['Help', 'help-modal'], ['Online', 'online-players-modal']]){
	test(`${label} opens its dialog`, async({page}) => {
		await load(page, {width: 1400});
		// Join Game and Watch are there logged in
		reply('Login or Register', 'Welcome bob!');
		await toBoard(page);
		await page.locator('#main-nav button', {hasText: label}).click();
		await expect(page.locator(`#${dialog}.show`)).toBeVisible();
	});
}

test('the links: the games database and Discord in a new tab, the ratings in the app', async({page}) => {
	await load(page, {width: 1400});
	expect(await page.locator('#main-nav a').evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute('href'), a.target]))).toEqual([
		['Games Database', '/games', '_blank'],
		['Ratings', '/ratings', ''],
		['Events', '/events', ''],
		['Find Players', 'https://discord.gg/2xEt42X', '_blank']
	]);
});

test('Events opens the events on a page of their own, over the board, without a close button', async({page}) => {
	await load(page, {width: 1400});
	reply('Login or Register', 'Welcome bob!');
	await toBoard(page);
	await page.locator('#events-button').click();
	await expect(page).toHaveURL(/\/events$/);
	await expect(page.locator('#events')).toBeInViewport();
	await expect(page.locator('#landing')).toHaveCount(0);
	await expect(page.locator('#close-events')).toHaveCount(0);
	await page.locator('#board-link').click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('#events')).toBeHidden();
});

test('a narrow screen folds the menu away behind a button', async({page}) => {
	await load(page, {width: 800});
	reply('Login or Register');
	await toBoard(page);
	await expect.poll(() => showing(page)).toEqual(['soundon', 'login-button', 'mobile-open', 'menu-wrapper', 'ratings-link']);
	expect(await header(page).evaluate((h) => h.getBoundingClientRect().height)).toBe(36);
	await shot(page, 'narrow-closed.png');

	await page.locator('#menu-toggle button').click();
	expect(await showing(page)).toEqual(['soundon', 'login-button', 'mobile-close', 'menu-wrapper', 'ratings-link']);
	expect(await header(page).evaluate((h) => h.getBoundingClientRect().height)).toBeGreaterThan(300);
	await shot(page, 'narrow-open.png');

	// closed again by the button, by choosing an item, and by the window changing size
	await page.locator('#menu-toggle button').click();
	expect(await header(page).evaluate((h) => h.getBoundingClientRect().height)).toBe(36);
	await page.locator('#menu-toggle button').click();
	await page.locator('#main-nav button', {hasText: 'Help'}).click();
	expect(await header(page).evaluate((h) => h.getBoundingClientRect().height)).toBe(36);
	expect(await showing(page)).toContain('mobile-open');
	await page.evaluate(() => hideDialog('help-modal'));
	await page.locator('#menu-toggle button').click();
	await page.setViewportSize({width: 790, height: 720});
	await expect.poll(() => header(page).evaluate((h) => h.getBoundingClientRect().height)).toBe(36);
});

test('a phone gets a fullscreen button in the menu', async({browser}) => {
	const context = await browser.newContext({userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'});
	const page = await context.newPage();
	await load(page, {width: 1400});
	await expect(page.locator('#main-nav button[title="Toggle Fullscreen"]')).toHaveCount(1);
	await context.close();
});

test('a desktop gets none', async({page}) => {
	await load(page, {width: 1400});
	await expect(page.locator('#main-nav button[title="Toggle Fullscreen"]')).toHaveCount(0);
});
