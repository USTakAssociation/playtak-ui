/**
 * The game clocks: still until the first move, then the side to move counting down from the server's
 * Time, stopped by the game's end.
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
	await page.evaluate(() => hideElement('landing'));
	await page.evaluate(() => (window.playtakSession ? playtakSession.guestLogIn() : server.guestlogin()));
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
});

function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}
const clocks = (page) => page.evaluate(() => ['white', 'black'].map((who) => document.getElementById(`player-${who}-time`)?.textContent ?? document.querySelector(`.player${who === 'white' ? 1 : 2}-time`)?.textContent));

test('still before the first move, then the side to move runs, and the end stops it', async({page}) => {
	reply('Game Start 8 Guest1 vs bob white 5 60 20 0 0 21 1 0 0 0 0 0 0', 'Game#8 Time 60 60');
	await expect.poll(() => clocks(page)).toEqual(['1:00', '1:00']);
	await page.waitForTimeout(1500);
	expect(await clocks(page)).toEqual(['1:00', '1:00']);

	// white's move: black's clock runs below a minute, so in seconds and tenths
	reply('Game#8 Time 60 60', 'Game#8 P A1');
	await expect.poll(() => clocks(page), {timeout: 3000}).toEqual(['1:00', expect.stringMatching(/^5\d\.\d$/)]);
	const running = (await clocks(page))[1];
	await page.waitForTimeout(500);
	expect((await clocks(page))[1]).not.toBe(running);

	reply('Game#8 Over 0-1');
	await page.waitForTimeout(300);
	const ended = await clocks(page);
	await page.waitForTimeout(1000);
	expect(await clocks(page)).toEqual(ended);
});
