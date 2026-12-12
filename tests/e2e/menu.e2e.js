/**
 * The drop-down menus: a seek's and a game's details, and the settings drawer's style pickers. A
 * click opens and closes one; a click elsewhere, Esc, a choice or another menu closes it.
 */

import {test, expect}from '@playwright/test';

// the details menus show only on narrow screens
test.use({viewport: {width: 800, height: 700}});

let socket;

test.beforeEach(async({page}) => {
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
	await page.evaluate(() => playtakSession.hideLanding());
	await page.evaluate(() => playtakSession.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	reply(
		'Seek new 1 alice 6 900 20 0 A 0 30 1 0 0 0 0 0 0 0',
		'Seek new 2 bob 5 600 10 0 W 4 21 1 0 0 20 300 0 0 0',
		'GameList Add 12 alice bobby 5 600 30 1 4 21 1 0 1 20 60 1',
		'GameList Add 13 carol dave 6 900 20 0 0 30 1 0 0 0 0 0'
	);
});

// for each menu: whether it shows, and what its button says of it
async function state(page, menus){
	await page.waitForTimeout(200);
	return page.evaluate((menus) => menus.map(([button, menu]) => {
		const shown = document.getElementById(menu).classList.contains('show');
		return `${shown ? 'open' : 'shut'} ${document.getElementById(button).getAttribute('aria-expanded')}`;
	}), menus);
}

async function steps(page, menus, list){
	const out = [];
	for(const step of list){
		await step();
		out.push(await state(page, menus));
	}
	return out;
}

for(const [dialog, a, b] of [['joingame-modal', 'seek-1', 'seek-2'], ['watchgame-modal', 'game-12', 'game-13']]){
	test(`the details menus in ${dialog}`, async({page}) => {
		await page.evaluate((id) => showDialog(id), dialog);
		await expect(page.locator(`#${dialog}.show`)).toBeVisible();
		const menus = [[a, `${a}-menu`], [b, `${b}-menu`]];
		const click = (id) => () => page.locator(`#${id}`).click();
		// the open menu may lie over the other's button
		const press = (id) => () => page.locator(`#${id}`).dispatchEvent('click');
		expect(await steps(page, menus, [
			click(a), click(a),
			click(a), () => page.locator(`#${dialog} .modal-title`).click(),
			click(a), () => page.keyboard.press('Escape'),
			click(a), press(b),
			() => page.locator(`#${b}-menu .dropdown-item >> nth=-1`).click()
		])).toEqual([
			['open true', 'shut false'], ['shut false', 'shut false'],
			['open true', 'shut false'], ['shut false', 'shut false'],
			['open true', 'shut false'], ['shut false', 'shut false'],
			['open true', 'shut false'], ['shut false', 'open true'],
			['shut false', 'shut false']
		]);
		// Esc took the menu, not the dialog, and handed focus back to its button
		await expect(page.locator(`#${dialog}`)).toBeVisible();
	});
}

test('the style menus in the settings drawer', async({page}) => {
	await page.evaluate(() => toggleSettingsDrawer());
	await expect(page.locator('#settings-drawer')).toBeVisible();
	const menus = [['white_piece_select', 'white_piece_options'], ['black_piece_select', 'black_piece_options']];
	expect(await steps(page, menus, [
		() => page.locator('#white_piece_select').click(),
		() => page.keyboard.press('Escape'),
		() => page.locator('#white_piece_select').click(),
		() => page.locator('#black_piece_select').dispatchEvent('click'),
		() => page.locator('#black_black_marble_piece').click()
	])).toEqual([
		['open true', 'shut false'],
		['shut false', 'shut false'],
		['open true', 'shut false'],
		['shut false', 'open true'],
		['shut false', 'shut false']
	]);
	expect(await page.evaluate(() => playtakSettings.get('pieceStyleBlack'))).toBe('black_marble');
});

test('a new window size closes a menu', async({page}) => {
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('#white_piece_select').click();
	await expect(page.locator('#white_piece_options')).toBeVisible();
	await page.setViewportSize({width: 900, height: 700});
	await expect(page.locator('#white_piece_options')).toBeHidden();
	await expect(page.locator('#white_piece_select')).toHaveAttribute('aria-expanded', 'false');
});

test('Esc hands focus back to the menu\'s button', async({page}) => {
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('#white_piece_select').click();
	await page.keyboard.press('Escape');
	expect(await page.evaluate(() => document.activeElement.id)).toBe('white_piece_select');
});

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

// Bootstrap stopped at either end; the menus now wrap round, as the chat's did
test('the arrow keys open a menu and step round its items', async({page}) => {
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('#white_piece_select').focus();
	const focused = () => page.evaluate(() => {
		const items = [...document.querySelectorAll('#white_piece_options .dropdown-item')];
		return [document.getElementById('white_piece_options').classList.contains('show'), items.indexOf(document.activeElement)];
	});
	const seen = [];
	for(const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp']){
		await page.keyboard.press(key);
		seen.push(await focused());
	}
	const last = await page.locator('#white_piece_options .dropdown-item').count() - 1;
	expect(seen).toEqual([[true, -1], [true, 0], [true, 1], [true, 0], [true, last], [true, last - 1]]);
});
