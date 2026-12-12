/**
 * The side panels: the game panel on the left and chat on the right, each with a tab that shows and
 * hides it; shown on a wide window and hidden on a narrow one until chosen, the choice kept for next
 * time; the chat's width; the settings drawer; and the button that brings back the game over box.
 */

import {test, expect}from '@playwright/test';

let socket;

async function load(page, {width = 1280} = {}){
	await page.setViewportSize({width, height: 800});
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			if(String(m).startsWith('Login Guest')){reply('Welcome Guest1!');}
		});
	});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => (window.playtakSession ? playtakSession.hideLanding() : hideElement('landing')));
	await page.mouse.move(640, 790);
}

function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

// each panel shown or not, its tab's arrow turned or not, and where the tab sits
const panels = (page) => page.evaluate(() => {
	const box = (id) => document.getElementById(id).getBoundingClientRect();
	const turned = (id) => document.getElementById(id).classList.contains('side-panel__arrow--turned');
	return {
		notation: !document.getElementById('game-drawer').hasAttribute('hidden'),
		notationArrow: turned('notation-arrow'),
		notationTab: Math.round(box('notation-toggle-text').left),
		chat: !document.getElementById('chat-drawer').hasAttribute('hidden'),
		chatArrow: turned('chat-arrow'),
		chatTab: Math.round(innerWidth - box('chat-toggle-button').right),
		chatWidth: Math.round(box('chat-drawer').width)
	};
});
const SHOWN = {notation: true, notationArrow: true, notationTab: 200, chat: true, chatArrow: false, chatTab: 192, chatWidth: 192};
const HIDDEN = {notation: false, notationArrow: false, notationTab: 0, chat: false, chatArrow: true, chatTab: 0, chatWidth: 0};

test('a wide window shows both panels, and each tab hides and shows its own', async({page}) => {
	await load(page);
	expect(await panels(page)).toEqual(SHOWN);
	await expect(page.locator('#notation-toggle-text')).toHaveScreenshot('notation-tab-shown.png');
	await expect(page.locator('#chat-toggle-button')).toHaveScreenshot('chat-tab-shown.png');

	await page.locator('#notation-toggle-text').click();
	expect(await panels(page)).toEqual({...SHOWN, notation: false, notationArrow: false, notationTab: 0});
	await page.locator('#chat-toggle-button').click();
	expect(await panels(page)).toEqual(HIDDEN);
	await page.mouse.move(640, 790);
	await expect(page.locator('#notation-toggle-text')).toHaveScreenshot('notation-tab-hidden.png');
	await expect(page.locator('#chat-toggle-button')).toHaveScreenshot('chat-tab-hidden.png');

	await page.locator('#notation-toggle-text').click();
	await page.locator('#chat-toggle-button').click();
	expect(await panels(page)).toEqual(SHOWN);
});

test('a narrow window hides both until shown', async({page}) => {
	await load(page, {width: 500});
	expect(await panels(page)).toEqual(HIDDEN);
	await page.locator('#chat-toggle-button').click();
	expect((await panels(page)).chat).toBe(true);
});

test('what was chosen is kept for the next visit', async({page}) => {
	await load(page);
	await page.locator('#chat-toggle-button').click();
	await page.reload();
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	expect(await panels(page)).toEqual({...SHOWN, chat: false, chatArrow: true, chatTab: 0, chatWidth: 0});
});

test('the chat\'s width moves its tab, and is kept', async({page}) => {
	await load(page);
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('#settings-drawer .nav-link[href="#interface"]').click();
	await page.locator('#chat-size-slider').fill('300');
	expect(await panels(page)).toEqual({...SHOWN, chatTab: 312, chatWidth: 312});
	await page.reload();
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	expect(await panels(page)).toEqual({...SHOWN, chatTab: 312, chatWidth: 312});
});

test('messaging a player opens the chat', async({page}) => {
	await load(page);
	await page.locator('#chat-toggle-button').click();
	await page.evaluate(() => server.messagePlayer('dora'));
	expect(await panels(page)).toEqual(SHOWN);
});

test('the settings drawer opens and closes', async({page}) => {
	await load(page);
	await page.evaluate(() => toggleSettingsDrawer());
	await expect(page.locator('#settings-drawer')).toBeVisible();
	await page.evaluate(() => toggleSettingsDrawer());
	await expect(page.locator('#settings-drawer')).toBeHidden();
});

test('after a game, a button brings back the game over box, until the next game', async({page}) => {
	await load(page);
	await page.evaluate(() => (window.playtakSession ? playtakSession.guestLogIn() : server.guestlogin()));
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	await expect(page.locator('#open-game-over')).toBeHidden();
	reply('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0', 'Game#8 Over 0-R');
	await expect(page.locator('#gameoveralert')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('#gameoveralert')).toBeHidden();
	await expect(page.locator('#open-game-over')).toBeVisible();
	await page.mouse.move(640, 790);
	await expect(page.locator('#open-game-over')).toHaveScreenshot('open-game-over.png');
	await page.locator('#open-game-over button').click();
	await expect(page.locator('#gameoveralert')).toBeVisible();
	await page.keyboard.press('Escape');
	reply('Game Start 9 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0');
	await expect(page.locator('#open-game-over')).toBeHidden();
});
