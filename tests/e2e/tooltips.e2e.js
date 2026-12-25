/**
 * The help texts: hovering an element that has one shows it in a tooltip, on the side it asks for or
 * the one with most room, in the dialog when the element is in one; leaving hides it, and the
 * browser's own tooltip never shows as well. The Help texts setting turns them off.
 */

import {test, expect}from '@playwright/test';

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
	await page.evaluate(() => sessionStore.landing = false);
	// logged in, as the header's game items and New Game's seek tab are only there then
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	// moved away first, so that nothing starts out hovered
	await page.mouse.move(640, 700);
});

// the element whose help text this is, before or after it has been shown
const tipped = (page, text) => page.locator(`[title="${text}"], [data-original-title="${text}"]`).first();

// the tooltip against the element: its side, where it is drawn, its place and size, its arrow and its text
async function tip(page, target){
	// held, not looked up again: while hovered the title is kept off it
	const el = await (typeof target === 'string' ? tipped(page, target) : target).elementHandle();
	await el.hover();
	await expect(page.locator('.tooltip.show')).toBeVisible();
	// past the fade
	await page.waitForTimeout(300);
	return el.evaluate((el) => {
		const tooltip = document.querySelector('.tooltip');
		const [a, b] = [el.getBoundingClientRect(), tooltip.getBoundingClientRect()];
		const arrow = tooltip.querySelector('.arrow').getBoundingClientRect();
		return {
			side: [...tooltip.classList].find((c) => c.startsWith('bs-tooltip-')),
			in: tooltip.parentElement.closest('dialog')?.id ?? tooltip.parentElement.tagName,
			// the browser's own tooltip would show the title
			title: el.getAttribute('title') || '',
			at: [b.left - a.left, b.top - a.top, b.width, b.height].map(Math.round),
			arrow: [arrow.left - b.left, arrow.top - b.top].map(Math.round),
			html: tooltip.querySelector('.tooltip-inner').innerHTML
		};
	});
}

// a dialog open and done sliding in, so a tooltip is placed where the dialog comes to rest
async function opened(page, id){
	await expect(page.locator(`#${id}.show`)).toBeVisible();
	await page.locator(`#${id}`).evaluate((d) => Promise.all(d.getAnimations({subtree: true}).map((a) => a.finished)));
}

async function away(page){
	await page.mouse.move(640, 700);
	await expect(page.locator('.tooltip')).toHaveCount(0);
}

test('the header, the side bars and the game panel', async({page}) => {
	const seen = {};
	for(const text of ['Sound is on', 'Games in progress', 'Click to show/hide notation', 'Click to show/hide chat',
		'Undo move - Only works if your opponent undoes as well', 'Jump to the end of the game']){
		seen[text] = await tip(page, text);
		await away(page);
	}
	expect(JSON.stringify(seen, null, '\t')).toMatchSnapshot('page.json');
});

test('the settings drawer', async({page}) => {
	await page.evaluate(() => toggleSettingsDrawer());
	const seen = {};
	for(const text of ['Interface settings', 'Enable help texts like these']){
		if(text === 'Enable help texts like these'){await page.locator('a[href="#interface"]').click();}
		seen[text] = await tip(page, text);
		await away(page);
	}
	expect(JSON.stringify(seen, null, '\t')).toMatchSnapshot('drawer.json');
});

test('a dialog', async({page}) => {
	await page.evaluate(() => showDialog('creategamemodal'));
	await opened(page, 'creategamemodal');
	const seen = {};
	for(const text of ['Enter the name of another player to allow only that player to join', 'Select your color, white will move first']){
		seen[text] = await tip(page, text);
		await away(page);
	}
	expect(JSON.stringify(seen, null, '\t')).toMatchSnapshot('dialog.json');
});

test.describe('narrow', () => {
	test.use({viewport: {width: 800, height: 700}});

	test('a seek\'s details, on the left, and its rules, with markup', async({page}) => {
		await page.evaluate(() => sessionStore.guestLogIn());
		await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
		reply('Seek new 2 bob 5 600 10 0 W 4 21 1 0 0 20 300 0 0 0');
		await page.evaluate(() => showDialog('joingame-modal'));
		await opened(page, 'joingame-modal');
		const seen = {
			details: await tip(page, 'Game details'),
			// a help text with markup
			rules: (await away(page), await tip(page, page.locator('#seeklist .seek2 .lobby-table__rules')))
		};
		expect(JSON.stringify(seen, null, '\t')).toMatchSnapshot('seek.json');
	});
});

test('leaving puts the title back, and a tooltip shows again on the next hover', async({page}) => {
	const text = 'Sound is on';
	await tip(page, text);
	await away(page);
	const first = await tip(page, text);
	expect(first.html).toBe(text);
	await away(page);
});

test('with help texts off, none shows', async({page}) => {
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('a[href="#interface"]').click();
	await page.locator('#hover-checkbox').uncheck();
	await page.evaluate(() => toggleSettingsDrawer());
	for(const text of ['Sound is on', 'Games in progress']){
		await tipped(page, text).hover();
		await page.waitForTimeout(300);
		await expect(page.locator('.tooltip')).toHaveCount(0);
	}
});

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}
