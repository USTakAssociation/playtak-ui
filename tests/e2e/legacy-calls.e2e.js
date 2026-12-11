/**
 * Every control Vue draws that calls into the old scripts reaches them. A template looks a bare name
 * up on its component, not on the page, so a call to a global from one silently did nothing.
 */

import {test, expect}from '@playwright/test';

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	// each global records its call instead of acting
	await page.evaluate(() => {
		window.calls = [];
		const record = (owner, name, as = name) => {owner[name] = (...args) => window.calls.push([as, ...args].join(' '));};
		for(const name of ['undoButton', 'fastrewind', 'stepback', 'stepforward', 'fastforward', 'downloadNotation', 'copyNotationLink',
			'copyGameIdToClipboard', 'copyNotationToClipboard', 'openInPtnNinja', 'load']){
			record(window, name);
		}
		for(const name of ['draw', 'giveTime', 'resign', 'rematch', 'removeseek']){record(server, name, 'server.' + name);}
	});
});

// clicked as a script would: some are hidden until a game needs them
async function click(page, controls){
	for(const selector of controls){await page.locator(selector).dispatchEvent('click');}
	return page.evaluate(() => window.calls);
}

test('the game panel', async({page}) => {
	const buttons = await page.locator('#rmenu .optlist > *').count();
	const calls = await click(page, Array.from({length: buttons}, (_, i) => `#rmenu .optlist > * >> nth=${i}`));
	expect(calls).toEqual(['undoButton', 'server.draw', 'server.giveTime', 'server.resign',
		'fastrewind', 'stepback', 'stepforward', 'fastforward', 'downloadNotation download_notation', 'copyNotationLink']);
});

test('the game over dialog', async({page}) => {
	expect(await click(page, ['#gameoveralert .game-over-action-button >> nth=0', '#rematch', '#gameoveralert .game-over-action-button >> nth=2',
		'#gameoveralert .game-over-action-button >> nth=3', '#download_notation_go', '#gameoveralert .game-over-action-button >> nth=5'])).toEqual([
		'copyGameIdToClipboard', 'server.rematch', 'copyNotationToClipboard', 'openInPtnNinja', 'downloadNotation download_notation_go', 'copyNotationLink'
	]);
});

test('the new game dialog', async({page}) => {
	expect(await click(page, ['#removeSeek', '#load-game button.btn-primary'])).toEqual(['server.removeseek', 'load']);
});
