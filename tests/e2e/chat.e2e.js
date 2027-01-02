/**
 * Chat as players use it: rooms and which one has unread messages, closing a
 * room, sending to the right place, message formatting and your own name, the
 * menu on a player's name, the formatting shortcuts and hiding the times.
 * The fake server answers a guest login and records every line the client sends.
 */

import {test, expect}from '@playwright/test';

let socket;
let sent;
let errors;

test.use({timezoneId: 'UTC'});

test.beforeEach(async({page}) => {
	sent = [];
	errors = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.clock.setFixedTime(new Date('2026-12-08T12:34:00Z'));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			const line = String(m).trim();
			if(line !== 'PING'){sent.push(line);}
			if(line.startsWith('Login Guest')){reply('Welcome Guest1!', 'Online 3');}
		});
	});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => sessionStore.landing = false);
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	sent.length = 0;
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

const rooms = (page) => page.locator('#roomslist .chat__room').evaluateAll((hs) => hs.map((h) =>
	h.textContent.trim() + (h.classList.contains('chat__room--selected') ? ' (selected)' : '') + (h.classList.contains('chat__room--unread') ? ' (unread)' : '')));
const room = (page, name) => page.locator('#roomslist .chat__room', {hasText: name});
const shown = (page) => page.locator('#room_divs .chat__body--selected');
async function say(page, text){
	await page.locator('#chat-me').fill(text);
	await page.locator('#chat-me').press('Enter');
}

test('a message in another room marks it unread and lists it under the open room', async({page}) => {
	reply('Joined room lobby');
	await expect.poll(() => rooms(page)).toEqual(['lobby (selected)', 'Global']);
	reply('Shout <alice> hello');
	await expect.poll(() => rooms(page)).toEqual(['lobby (selected)', 'Global (unread)']);
	await expect(room(page, 'Global').locator('.chat__unread')).toHaveCount(1);

	await room(page, 'Global').click();
	await expect.poll(() => rooms(page)).toEqual(['Global (selected)', 'lobby']);
	await expect(room(page, 'Global').locator('.chat__unread')).toHaveCount(0);
	await expect(shown(page)).toContainText('alice: hello');
});

test('a private message from someone new opens their room without switching to it', async({page}) => {
	reply('Tell <carol> psst');
	await expect.poll(() => rooms(page)).toEqual(['Global (selected)', 'carol (unread)']);
	await room(page, 'carol').click();
	await expect(shown(page)).toContainText('carol: psst');
});

test('each room sends to its own place, and the box empties after sending', async({page}) => {
	await say(page, 'hi all');
	reply('Joined room lobby');
	await expect(room(page, 'lobby')).toBeVisible();
	await say(page, 'hi lobby');
	reply('Tell <carol> psst');
	await room(page, 'carol').click();
	await say(page, 'hi carol');
	reply('Is Mod');
	await room(page, 'Moderate Tak').click();
	await say(page, 'kick x');
	await expect.poll(() => sent).toEqual(['Shout hi all', 'ShoutRoom lobby hi lobby', 'Tell carol hi carol', 'kick x']);
	await expect(page.locator('#chat-me')).toHaveValue('');
});

test('your own words come back as the server echoes them', async({page}) => {
	reply('Told <carol> on my way');
	await room(page, 'carol').click();
	await expect(shown(page)).toContainText('Guest1: on my way');
	reply('sudoReply done');
	await room(page, 'Moderate Tak').count().then((n) => expect(n).toBe(0));
	reply('Is Mod', 'sudoReply done');
	await room(page, 'Moderate Tak').click();
	await expect(shown(page)).toContainText('>: done');
});

test('closing a room leaves it, and closing the open one goes back to Global', async({page}) => {
	reply('Joined room lobby', 'Tell <carol> psst');
	// a room with news is listed right under the open one
	await expect.poll(() => rooms(page)).toEqual(['lobby (selected)', 'carol (unread)', 'Global']);
	await room(page, 'lobby').locator('.chat__close').click();
	await expect.poll(() => rooms(page)).toEqual(['Global (selected)', 'carol (unread)']);
	expect(sent).toEqual(['LeaveRoom lobby']);
	await room(page, 'carol').locator('.chat__close').click();
	await expect.poll(() => rooms(page)).toEqual(['Global (selected)']);
	expect(sent).toEqual(['LeaveRoom lobby']);
	await expect(room(page, 'Global').locator('.chat__close')).toHaveCount(0);
});

test('a game room is named after its players', async({page}) => {
	reply('Joined room alice-bob');
	await expect.poll(() => rooms(page)).toEqual(['alice vs bob (selected)', 'Global']);
});

test('messages are formatted, and your name stands out unless it is part of a link', async({page}) => {
	reply(
		'Shout <alice> **bold** *it* __under__ ~~gone~~ `x<y` [site](https://a.example/b) https://c.example <b>raw</b>',
		'Shout <alice> hey Guest1!',
		'Shout <alice> see https://x.example/Guest1'
	);
	await expect(shown(page)).toContainText('see');
	const html = await shown(page).evaluate((b) => b.innerHTML);
	for(const part of ['<strong>bold</strong>', '<em>it</em>', '<u>under</u>', '<del>gone</del>', '<code>x&lt;y</code>',
		'<a href="https://a.example/b" target="_blank" rel="noopener">site</a>',
		'<a href="https://c.example" target="_blank" rel="noopener">https://c.example</a>', '&lt;b&gt;raw&lt;/b&gt;',
		'hey <span class="chatmyname">Guest1</span>!']){
		expect(html).toContain(part);
	}
	expect(await shown(page).locator('.chatmyname').count()).toBe(1);
});

test('the times go and come back with the setting, the new ones too', async({page}) => {
	reply('Shout <alice> one');
	await expect(shown(page).locator('.chat__time')).toHaveText(['12:34']);
	// the drawer's checkbox, which is hidden while the drawer is closed
	await page.evaluate(() => document.getElementById('hide-chat-time').click());
	await expect(shown(page).locator('.chat__time')).toBeHidden();
	await page.clock.setFixedTime(new Date('2026-12-08T12:35:00Z'));
	reply('Shout <alice> two');
	await expect(shown(page)).toContainText('two');
	await expect(shown(page).locator('.chat__time')).toHaveCount(2);
	await expect(shown(page).locator('.chat__time').nth(1)).toBeHidden();
	// the drawer's checkbox, which is hidden while the drawer is closed
	await page.evaluate(() => document.getElementById('hide-chat-time').click());
	await expect(shown(page).locator('.chat__time')).toHaveText(['12:34', '12:35']);
	expect(await page.evaluate(() => playtakSettings.get('hideChatTimes'))).toBe(false);
});

test('a player\'s name opens a menu: private chat, challenge, past games', async({page}) => {
	reply('Shout <alice> hello');
	const name = shown(page).locator('.chat__name', {hasText: 'alice'});

	await name.click();
	await page.getByText('Private chat', {exact: true}).click();
	await expect.poll(() => rooms(page)).toEqual(['alice (selected)', 'Global']);
	// the menu closes once a choice is made (today's stays open over the chat: fixed in the Vue version)
	await expect(page.getByText('Private chat', {exact: true})).toBeHidden();

	await room(page, 'Global').click();
	await name.click();
	await page.getByText('Challenge', {exact: true}).click();
	await expect(page.getByText('Challenge', {exact: true})).toBeHidden();
	await expect(page.locator('#creategamemodal')).toBeVisible();
	await expect(page.locator('#opname')).toHaveValue('alice');
	await page.evaluate(() => hideDialog('creategamemodal'));
	await expect(page.locator('#creategamemodal')).toBeHidden();

	// the address the tab opens at, without going to the network
	await page.evaluate(() => {
		window.open = (url) => {
			window.opened = url;
		};
	});
	await name.click();
	await page.getByText('Past Games', {exact: true}).click();
	expect(await page.evaluate(() => window.opened)).toBe('https://www.playtak.com/games/search?player_white=alice&mirror=true');
});

test('your own name offers only your past games', async({page}) => {
	reply('Shout <Guest1> hi', 'Shout <alice> hello');
	await shown(page).locator('.chat__name', {hasText: 'Guest1'}).click();
	await expect(page.getByRole('menuitem')).toHaveText(['Past Games']);
	await page.keyboard.press('Escape');
	await shown(page).locator('.chat__name', {hasText: 'alice'}).click();
	await expect(page.getByRole('menuitem')).toHaveText(['Private chat', 'Challenge', 'Past Games']);
});

// it drops from the name, wherever on it the click falls, and clicking the name again shuts it
test('the name menu sits under the name', async({page}) => {
	reply('Shout <alice> hello');
	const name = shown(page).locator('.chat__name', {hasText: 'alice'});
	const menu = page.getByRole('menu');
	const at = async() => {
		const [n, m] = [await name.boundingBox(), await menu.boundingBox()];
		return [Math.round(m.x - n.x), Math.round(m.y - (n.y + n.height))];
	};
	await name.click({position: {x: 2, y: 2}});
	const first = await at();
	await name.click({position: {x: 2, y: 2}});
	await expect(menu).toBeHidden();
	const box = await name.boundingBox();
	await name.click({position: {x: box.width - 2, y: box.height - 2}});
	expect(await at()).toEqual(first);
	expect(first[0]).toBe(0);
	// the menu's margin below the name, and no more
	expect(first[1]).toBeGreaterThanOrEqual(0);
	expect(first[1]).toBeLessThanOrEqual(3);
});

test('the name menu follows the name as the chat scrolls', async({page}) => {
	reply(...Array.from({length: 40}, (_, i) => `Shout <alice> line ${i}`));
	const name = shown(page).locator('.chat__name', {hasText: 'alice'}).nth(30);
	const menu = page.getByRole('menu');
	const gap = async() => {
		const [n, m] = [await name.boundingBox(), await menu.boundingBox()];
		return [Math.round(m.x - n.x), Math.round(m.y - n.y)];
	};
	await name.scrollIntoViewIfNeeded();
	await name.click();
	const before = await gap();
	const top = (await name.boundingBox()).y;
	await page.locator('#room_divs').evaluate((box) => box.scrollBy(0, -40));
	await expect.poll(async() => (await name.boundingBox()).y).toBeGreaterThan(top);
	// the menu moves on the next frame
	await expect.poll(gap).toEqual(before);
	await expect(menu).toBeVisible();
});

test('the shortcuts wrap the selection in formatting, a pasted link over a selection makes a link, and both are sent', async({page}) => {
	const box = page.locator('#chat-me');
	const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
	await box.fill('make it bold');
	await box.evaluate((el) => el.setSelectionRange(8, 12));
	await box.press(`${mod}+b`);
	await expect(box).toHaveValue('make it **bold**');
	await box.press('End');
	await box.press(`${mod}+e`);
	await expect(box).toHaveValue('make it **bold**``');
	await box.fill('strike');
	await box.evaluate((el) => el.select());
	await box.press(`${mod}+Shift+x`);
	await expect(box).toHaveValue('~~strike~~');

	await box.fill('this site');
	await box.evaluate((el) => el.setSelectionRange(5, 9));
	await box.evaluate((el) => {
		const data = new DataTransfer();
		data.setData('text', 'https://playtak.com');
		el.dispatchEvent(new ClipboardEvent('paste', {clipboardData: data, bubbles: true, cancelable: true}));
	});
	await expect(box).toHaveValue('this [site](https://playtak.com)');
	// what is sent is what the box shows, shortcuts and all
	await box.press('Enter');
	await expect.poll(() => sent).toEqual(['Shout this [site](https://playtak.com)']);
});
