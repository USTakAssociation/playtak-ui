/**
 * Staying logged in and the connection: a kept log-in sent again when the server asks, given up after
 * three tries; reconnecting when the connection drops, with the log-in that worked (kept or not, guest
 * or player), unless you logged in from another window; a server that stops answering dropped and
 * reconnected; a guest's token reused for four hours, and a guest logged back in after a reload while it
 * lasts; logging out; and changing your password.
 *
 * Tests that wait out the reconnect timers run on Playwright's clock, so they skip the waits.
 *
 * The test plays the server's part.
 */

import {test, expect}from '@playwright/test';

let errors;
let sockets;
let sent;

async function load(page, {storage = {}, clock = false} = {}){
	errors = [];
	sockets = [];
	sent = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.route(/^http:\/\/localhost:\d+\/events$/, (r) => r.fulfill({json: {categories: [], data: []}}));
	// the local API; 3004 was the old Node API's port, which the build these tests were recorded on called
	await page.route(/^http:\/\/localhost:(3004|9998)\/v1\/ratings\/(\w+)$/, (r) => r.fulfill({json: {name: 'bob', rating: 1500}}));
	await page.routeWebSocket(/.*/, (ws) => {
		sockets.push(ws);
		ws.onMessage((m) => {sent.push(String(m).trim());});
	});
	if(Object.keys(storage).length){
		await page.addInitScript((s) => {
			if(window !== top || sessionStorage.getItem('seeded')){return;}
			for(const [k, v] of Object.entries(s)){localStorage.setItem(k, v);}
			sessionStorage.setItem('seeded', '1');
		}, storage);
	}
	if(clock){await page.clock.install();}
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => sockets.length).toBe(1);
}

// a guest logged in on the first socket
async function guestIn(page){
	reply('Login or Register');
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => lines('Login Guest').length).toBe(1);
	reply('Welcome Guest3!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest3');
}

test.afterEach(() => {
	expect(errors).toEqual([]);
});

const socket = () => sockets.at(-1);
function reply(...lines){
	for(const line of lines){socket().send(Buffer.from(line));}
}
const lines = (prefix) => sent.filter((l) => l.startsWith(prefix));
const banner = (page) => page.locator('#connection-banner');
const alertText = (page) => page.evaluate(() => document.querySelector('#alert-text')?.textContent ?? '');
const stored = (page) => page.evaluate(() => Object.fromEntries(['keeploggedin', 'usr', 'token', 'isLoggedIn', 'guesttoken'].map((k) => [k, localStorage.getItem(k)])));

test('a kept log-in is sent when the server asks, up to three times, then forgotten', async({page}) => {
	await load(page, {storage: {keeploggedin: 'true', usr: 'bob', token: 'tok'}});
	reply('Login or Register');
	await expect.poll(() => sent).toEqual(['Client TakWeb-22.04.12', 'Protocol 4', 'Login bob tok']);
	reply('Login or Register');
	reply('Login or Register');
	await expect.poll(() => lines('Login').length).toBe(3);
	reply('Login or Register');
	await expect.poll(() => stored(page)).toEqual({keeploggedin: null, usr: null, token: null, isLoggedIn: null, guesttoken: null});
	expect(lines('Login').length).toBe(3);
});

test('a kept log-in that works: in, and the tries start again', async({page}) => {
	await load(page, {storage: {keeploggedin: 'true', usr: 'bob', token: 'tok', isLoggedIn: 'true'}});
	reply('Login or Register');
	await expect.poll(() => lines('Login')).toEqual(['Login bob tok']);
	reply('Welcome bob!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('bob');
	await expect.poll(() => alertText(page)).toBe('You\'re logged in, bob!');
	expect(await stored(page)).toEqual({keeploggedin: 'true', usr: 'bob', token: 'tok', isLoggedIn: 'true', guesttoken: null});
});

test('already logged in elsewhere: told so, and the connection closed', async({page}) => {
	await load(page);
	reply('You\'re already logged in');
	await expect.poll(() => alertText(page)).toBe('You\'re disconnected from server');
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);
});

test('the connection lost while kept logged in: reconnecting every five seconds', async({page}) => {
	await load(page, {storage: {keeploggedin: 'true', usr: 'bob', token: 'tok'}});
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('bob');
	socket().close();
	await expect(banner(page)).toContainText('Connection lost.');
	expect(await page.evaluate(() => server.myname)).toBeNull();
	await expect.poll(() => sockets.length, {timeout: 8000}).toBe(2);
	// and logged in again once the server asks
	reply('Login or Register');
	await expect.poll(() => lines('Login').length).toBe(2);
});

test('the connection lost as a guest: reconnecting, the same guest again, and no more once logged out', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	socket().close();
	await expect(banner(page)).toContainText('Connection lost.');
	await page.clock.runFor(6000);
	await expect.poll(() => sockets.length).toBe(2);
	reply('Login or Register');
	await expect.poll(() => lines('Login Guest').length).toBe(2);
	expect(lines('Login Guest')[1]).toBe(lines('Login Guest')[0]);
	reply('Welcome Guest3!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest3');
	await page.evaluate(() => server.logout());
	await page.clock.runFor(60000);
	expect(sockets.length).toBe(2);
});

test('the connection lost when not kept logged in: the same log-in again, never stored', async({page}) => {
	await load(page, {clock: true});
	await page.evaluate(() => sessionStore.logIn('bob', 'pw', false));
	await expect.poll(() => lines('Login')).toEqual(['Login bob pw']);
	reply('Welcome bob!');
	await expect.poll(() => page.evaluate(() => localStorage.isLoggedIn)).toBe('true');
	socket().close();
	await page.clock.runFor(6000);
	await expect.poll(() => sockets.length).toBe(2);
	reply('Login or Register');
	await expect.poll(() => lines('Login')).toEqual(['Login bob pw', 'Login bob pw']);
	expect(await stored(page)).toMatchObject({keeploggedin: null, usr: null, token: null});
});

test('after a drop the log-in is sent again up to three times, then forgotten', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	socket().close();
	await page.clock.runFor(6000);
	await expect.poll(() => sockets.length).toBe(2);
	reply('Login or Register');
	reply('Login or Register');
	reply('Login or Register');
	await expect.poll(() => lines('Login Guest').length).toBe(4);
	reply('Login or Register');
	socket().close();
	await expect.poll(() => alertText(page)).toBe('You\'re disconnected from server');
	await page.clock.runFor(60000);
	expect(lines('Login Guest').length).toBe(4);
	expect(sockets.length).toBe(2);
});

test('the banner says why once per drop, counts the tries that fail, and each try waits longer', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	// when each new socket is opened, by the page's clock
	await page.evaluate(() => {
		window.opened = [];
		const connect = takConnection.connect.bind(takConnection);
		takConnection.connect = () => {
			if(takConnection.state === WebSocket.CLOSED){window.opened.push(Date.now());}
			connect();
		};
	});
	const dropped = await page.evaluate(() => Date.now());
	socket().close();
	await expect(banner(page)).toContainText('Connection lost.');
	const reason = () => banner(page).locator('strong').locator('..').textContent();
	const why = await reason();
	// the first try, closed before the server says anything: the same reason, and the next try counted
	await page.clock.runFor(5000);
	await expect.poll(() => sockets.length).toBe(2);
	socket().close();
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);
	await expect(banner(page)).toContainText('(try 2)');
	expect(await reason()).toBe(why);
	// and no alert for it: the banner says it all
	expect(await alertText(page)).not.toContain('Connection');
	await page.clock.runFor(10000);
	await expect.poll(() => sockets.length).toBe(3);
	// half to all of five seconds, then of ten (a little over for the time the test itself takes)
	const [first, second] = await page.evaluate(() => window.opened);
	expect(first - dropped).toBeGreaterThanOrEqual(2500);
	expect(first - dropped).toBeLessThanOrEqual(5500);
	expect(second - first).toBeGreaterThanOrEqual(5000);
	expect(second - first).toBeLessThanOrEqual(10000);
});

test('a server that stops answering: the banner says so, then why once dropped at the check past 10 seconds, and goes once back', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	// the keepalive PING at 10 seconds goes unanswered
	await page.clock.runFor(10000);
	await expect.poll(() => sent).toContain('PING');
	await page.clock.runFor(4000);
	await expect(banner(page)).toContainText('The server isn\'t answering.');
	// still waiting at 8 seconds
	await page.clock.runFor(4000);
	await expect(banner(page)).toContainText('The server isn\'t answering.');
	expect(sockets.length).toBe(1);
	// dropped at 12
	await page.clock.runFor(4000);
	await expect(banner(page)).toContainText('Connection lost. The server stopped answering.');
	await expect(banner(page)).toContainText('code 4000');
	await page.clock.runFor(6000);
	await expect.poll(() => sockets.length).toBe(2);
	reply('Login or Register');
	await expect.poll(() => lines('Login Guest').length).toBe(2);
	reply('Welcome Guest3!');
	await expect(banner(page)).toBeHidden();
});

test('a server that answers late: the banner goes again, nothing dropped', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	await page.clock.runFor(14000);
	await expect(banner(page)).toContainText('The server isn\'t answering.');
	reply('OK');
	await expect(banner(page)).toBeHidden();
	expect(sockets.length).toBe(1);
});

test('Try now connects at once, without waiting for the next try', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	socket().close();
	await expect(banner(page)).toContainText('Reconnecting in');
	await banner(page).getByRole('button', {name: 'Try now'}).click();
	await expect.poll(() => sockets.length).toBe(2);
	reply('Login or Register');
	await expect.poll(() => lines('Login Guest').length).toBe(2);
});

test('a game in progress: the banner says it is kept, and the clock still runs', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	reply('Game Start 7 Guest3 vs bob white 5 600 10 0 0 21 1 0 0 0 0 0 0');
	await expect.poll(() => page.evaluate(() => gameData.id)).toBe(7);
	socket().close();
	await expect(banner(page)).toContainText('Your game is kept on the server, but your clock is still running.');
});

test('logged in from another window: no reconnecting, even when kept logged in', async({page}) => {
	await load(page, {storage: {keeploggedin: 'true', usr: 'bob', token: 'tok'}});
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('bob');
	reply('Message You\'ve logged in from another window. Disconnecting');
	await expect.poll(() => alertText(page)).toBe('Server says: You\'ve logged in from another window. Disconnecting');
	socket().close();
	await expect.poll(() => alertText(page)).toBe('You\'re disconnected from server');
	await page.waitForTimeout(6000);
	expect(sockets.length).toBe(1);
	// connecting is refused until a log-in is asked for again
	await page.evaluate(() => server.connect());
	await page.waitForTimeout(500);
	expect(sockets.length).toBe(1);
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => sockets.length).toBe(2);
});

test('a guest who reloads while the token lasts is logged back in as the same guest', async({page}) => {
	const later = String(Date.now() + 3600 * 1000);
	await load(page, {storage: {isLoggedIn: 'true', guesttoken: 'oldtoken', guesttokendecay: later}});
	reply('Login or Register');
	await expect.poll(() => lines('Login')).toEqual(['Login Guest oldtoken']);
	reply('Welcome Guest3!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest3');
});

test('a guest whose token has run out logs in by hand after a reload', async({page}) => {
	await load(page, {storage: {isLoggedIn: 'true', guesttoken: 'oldtoken', guesttokendecay: String(Date.now() - 1000)}});
	reply('Login or Register');
	await expect.poll(() => page.evaluate(() => sessionStore.status)).toBe('out');
	expect(lines('Login')).toEqual([]);
});

test('a player\'s log-in ends the guest session, so a reload doesn\'t bring the guest back', async({page}) => {
	await load(page, {storage: {guesttoken: 'oldtoken', guesttokendecay: String(Date.now() + 3600 * 1000)}});
	await page.evaluate(() => sessionStore.logIn('bob', 'pw', false));
	await expect.poll(() => lines('Login')).toEqual(['Login bob pw']);
	reply('Welcome bob!');
	await expect.poll(() => page.evaluate(() => localStorage.isLoggedIn)).toBe('true');
	expect(await page.evaluate(() => [localStorage.guesttoken, localStorage.guesttokendecay])).toEqual([undefined, undefined]);
});

test('a guest\'s token is kept for four hours, then made anew', async({page}) => {
	const later = Date.now() + 3600 * 1000;
	await load(page, {storage: {guesttoken: 'oldtoken', guesttokendecay: String(later)}});
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => lines('Login')).toEqual(['Login Guest oldtoken']);
	const decay = Number(await page.evaluate(() => localStorage.guesttokendecay));
	expect(Math.abs(decay - (Date.now() + 4 * 3600 * 1000))).toBeLessThan(60000);

	await page.evaluate(() => {localStorage.guesttokendecay = String(Date.now() - 1000);});
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => lines('Login').length).toBe(2);
	const fresh = lines('Login')[1].split(' ')[2];
	expect(fresh).toMatch(/^\w{20}$/);
	expect(fresh).not.toBe('oldtoken');
	expect(await page.evaluate(() => localStorage.guesttoken)).toBe(fresh);
});

test('logging out forgets everything kept, closes the connection, and frees the seek buttons', async({page}) => {
	await load(page, {storage: {keeploggedin: 'true', usr: 'bob', token: 'tok', guesttoken: 'g', guesttokendecay: '1'}});
	reply('Login or Register', 'Welcome bob!');
	// the welcome done, rating and all
	await expect.poll(() => page.evaluate(() => localStorage.isLoggedIn)).toBe('true');
	await page.evaluate(() => {gameStore.seekOut = true;});
	await page.evaluate(() => server.logout());
	expect(await page.evaluate(() => Object.fromEntries(['keeploggedin', 'usr', 'token', 'isLoggedIn', 'guesttoken', 'guesttokendecay'].map((k) => [k, localStorage.getItem(k)])))).toEqual({keeploggedin: null, usr: null, token: null, isLoggedIn: null, guesttoken: null, guesttokendecay: null});
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);
	expect(await page.evaluate(() => server.myname)).toBeNull();
	expect(await page.evaluate(() => ['createSeek', 'removeSeek'].map((id) => document.getElementById(id)?.hasAttribute('disabled') ?? null))).not.toContain(true);
	await page.waitForTimeout(6000);
	expect(sockets.length).toBe(1);
});

test('"keep me logged in" is saved as the server welcomes you, not once the ratings API answers', async({page}) => {
	await load(page);
	// a ratings API that never answers
	await page.route(/\/v1\/ratings\//, () => {});
	reply('Login or Register');
	await page.evaluate(() => sessionStore.logIn('bob', 'pw', true));
	await expect.poll(() => lines('Login bob')).toEqual(['Login bob pw']);
	reply('Welcome bob!');
	await expect.poll(() => stored(page)).toEqual({keeploggedin: 'true', usr: 'bob', token: 'pw', isLoggedIn: 'true', guesttoken: null});
});

test('logging out while a reconnect waits: no more connections', async({page}) => {
	await load(page, {clock: true});
	await guestIn(page);
	socket().close();
	await expect(banner(page)).toContainText('Connection lost.');
	await page.evaluate(() => server.logout());
	await expect(banner(page)).toBeHidden();
	await page.clock.runFor(60000);
	expect(sockets.length).toBe(1);
});

test('a rematch is a seek: Remove Seek withdraws it and frees Create', async({page}) => {
	await load(page);
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('bob');
	await page.evaluate(() => {
		gameStore.lastGame = {...gameData, id: 7, opponent: 'alice', my_color: 'white', time: 600, increment: 10};
		server.rematch();
		showDialog('creategamemodal');
	});
	await expect.poll(() => lines('Rematch 7').length).toBe(1);
	await expect(page.locator('#removeSeek')).toBeVisible();
	await expect(page.locator('#removeSeek')).toBeEnabled();
	await expect(page.locator('#createSeek')).toBeDisabled();
	await page.locator('#removeSeek').click();
	// the protocol withdraws your seek, a rematch included, with a size-0 seek
	await expect.poll(() => lines('Seek 0 ').length).toBe(1);
	await page.evaluate(() => showDialog('creategamemodal'));
	await expect(page.locator('#createSeek')).toBeEnabled();
	await expect(page.locator('#removeSeek')).toBeHidden();
});

test('changing your password: mismatched, then sent, then done', async({page}) => {
	await load(page);
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('bob');
	await page.evaluate(() => sessionStore.landing = false);
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('#settings-drawer .nav-link[href="#account"]').click();
	await page.locator('#cur-pwd').fill('old');
	await page.locator('#new-pwd').fill('one');
	await page.locator('#retype-new-pwd').fill('two');
	await page.locator('#account button[type="submit"]').click();
	await expect.poll(() => alertText(page)).toBe('Passwords don\'t match');
	expect(lines('ChangePassword')).toEqual([]);
	await page.locator('#retype-new-pwd').fill('one');
	await page.locator('#account button[type="submit"]').click();
	await expect.poll(() => lines('ChangePassword')).toEqual(['ChangePassword old one']);
	reply('Password changed');
	await expect.poll(() => alertText(page)).toBe('Password changed!');
});
