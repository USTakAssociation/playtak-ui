/**
 * Every control in the game panel, the game over box and the New Game dialog does its job: the moves
 * step, the PTN goes to the clipboard, a file or PTN Ninja, and the server's commands go out. These
 * were calls from templates to the old scripts' globals, which a template cannot reach.
 */

import {test, expect}from '@playwright/test';
import {readFile}from 'node:fs/promises';

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await page.evaluate(() => playtakSession.hideLanding());
	// a game three plies in, and each way out of the page recording instead of acting
	await page.evaluate(() => {
		load('[Size "5"][Player1 "alice"][Player2 "bob"]\n\n1. a1 e5 2. c3');
		window.calls = [];
		navigator.clipboard.writeText = (text) => {
			calls.push('clipboard ' + text.slice(0, 20));
			return Promise.resolve();
		};
		window.open = (url) => calls.push('open ' + url.slice(0, 21));
		for(const name of ['undo', 'draw', 'giveTime', 'resign', 'rematch', 'removeseek']){server[name] = () => calls.push('server.' + name);}
	});
	await page.evaluate(() => boardProbe.whenIdle());
});

// clicked as a script would: some are hidden until a game needs them
async function click(page, selector){
	await page.locator(selector).dispatchEvent('click');
	return page.evaluate(() => [calls.splice(0).join(', '), gameData.move_shown]);
}
// the downloaded file's text
async function downloaded(page, selector){
	const [download] = await Promise.all([page.waitForEvent('download'), page.locator(selector).dispatchEvent('click')]);
	return readFile(await download.path(), 'utf8');
}

test('the game panel', async({page}) => {
	const button = (i) => `#game-drawer .game-panel__actions > * >> nth=${i}`;
	expect(await page.locator('#game-drawer .game-panel__actions > *').count()).toBe(10);
	// your undo is the opponent's to grant, in a game against someone
	await page.evaluate(() => {gameData.is_scratch = false;});
	expect(await click(page, button(0))).toEqual(['server.undo', 3]);
	expect(await click(page, button(1))).toEqual(['server.draw', 3]);
	expect(await click(page, button(2))).toEqual(['server.giveTime', 3]);
	expect(await click(page, button(3))).toEqual(['server.resign', 3]);
	// to the start, a step on, a step back, to the end
	expect(await click(page, button(4))).toEqual(['', 0]);
	expect(await click(page, button(6))).toEqual(['', 1]);
	expect(await click(page, button(5))).toEqual(['', 0]);
	expect(await click(page, button(7))).toEqual(['', 3]);
	expect(await downloaded(page, button(8))).toContain('1. a1 e5\r\n2. c3');
	expect(await click(page, button(9))).toEqual(['clipboard https://www.playtak.', 3]);
});

test('the game over dialog', async({page}) => {
	const button = (i) => `#gameoveralert .game-over__action >> nth=${i}`;
	// a game loaded from PTN has no id
	expect(await click(page, button(0))).toEqual(['clipboard ', 3]);
	expect(await click(page, '#rematch')).toEqual(['server.rematch', 3]);
	expect(await click(page, button(2))).toEqual(['clipboard [Site "PlayTak.com"]', 3]);
	expect(await click(page, button(3))).toEqual(['open https://ptn.ninja/%5B', 3]);
	expect(await downloaded(page, '#download_notation_go')).toContain('[Player1 "alice"]');
	expect(await click(page, button(5))).toEqual(['clipboard https://www.playtak.', 3]);
});

test('the new game dialog', async({page}) => {
	expect(await click(page, '#removeSeek')).toEqual(['server.removeseek', 3]);
	// an empty Load Game box says what is wrong with it
	await click(page, '#load-game button.btn-primary');
	await expect(page.locator('#alert-text')).toHaveText('Invalid PTN: no size tag found');
});
