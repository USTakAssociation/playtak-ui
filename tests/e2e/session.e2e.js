/**
 * Staying logged in and the connection: a kept log-in sent again when the server asks, given up after
 * three tries; reconnecting every five seconds when the connection drops, unless you logged in from
 * another window or are not kept logged in; a guest's token reused for four hours; logging out; and
 * changing your password.
 *
 * The test plays the server's part.
 */

import {test, expect}from '@playwright/test';

let errors;
let sockets;
let sent;

async function load(page, {storage = {}} = {}){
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
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => sockets.length).toBe(1);
}

test.afterEach(() => {
	expect(errors).toEqual([]);
});

const socket = () => sockets.at(-1);
function reply(...lines){
	for(const line of lines){socket().send(Buffer.from(line));}
}
const lines = (prefix) => sent.filter((l) => l.startsWith(prefix));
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
	await expect.poll(() => alertText(page)).toBe('Connection lost. Trying to reconnect...');
	expect(await page.evaluate(() => server.myname)).toBeNull();
	await expect.poll(() => sockets.length, {timeout: 8000}).toBe(2);
	// and logged in again once the server asks
	reply('Login or Register');
	await expect.poll(() => lines('Login').length).toBe(2);
});

test('the connection lost when not kept logged in: no reconnecting', async({page}) => {
	await load(page);
	reply('Login or Register', 'Welcome Guest3!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest3');
	socket().close();
	await expect.poll(() => alertText(page)).toBe('You\'re disconnected from server');
	await page.waitForTimeout(6000);
	expect(sockets.length).toBe(1);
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
	await page.evaluate(() => (window.playtakSession ? playtakSession.guestLogIn() : server.guestlogin()));
	await expect.poll(() => sockets.length).toBe(2);
});

test('a guest\'s token is kept for four hours, then made anew', async({page}) => {
	const later = Date.now() + 3600 * 1000;
	await load(page, {storage: {guesttoken: 'oldtoken', guesttokendecay: String(later)}});
	await page.evaluate(() => (window.playtakSession ? playtakSession.guestLogIn() : server.guestlogin()));
	await expect.poll(() => lines('Login')).toEqual(['Login Guest oldtoken']);
	const decay = Number(await page.evaluate(() => localStorage.guesttokendecay));
	expect(Math.abs(decay - (Date.now() + 4 * 3600 * 1000))).toBeLessThan(60000);

	await page.evaluate(() => {localStorage.guesttokendecay = String(Date.now() - 1000);});
	await page.evaluate(() => (window.playtakSession ? playtakSession.guestLogIn() : server.guestlogin()));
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
	await page.evaluate(() => {
		document.getElementById('createSeek')?.setAttribute('disabled', '');
		document.getElementById('removeSeek')?.setAttribute('disabled', '');
	});
	await page.evaluate(() => server.logout());
	expect(await page.evaluate(() => Object.fromEntries(['keeploggedin', 'usr', 'token', 'isLoggedIn', 'guesttoken', 'guesttokendecay'].map((k) => [k, localStorage.getItem(k)])))).toEqual({keeploggedin: null, usr: null, token: null, isLoggedIn: null, guesttoken: null, guesttokendecay: null});
	await expect.poll(() => page.evaluate(() => takConnection.state)).toBe(3);
	expect(await page.evaluate(() => server.myname)).toBeNull();
	expect(await page.evaluate(() => ['createSeek', 'removeSeek'].map((id) => document.getElementById(id)?.hasAttribute('disabled') ?? null))).not.toContain(true);
	await page.waitForTimeout(6000);
	expect(sockets.length).toBe(1);
});

test('changing your password: mismatched, then sent, then done', async({page}) => {
	await load(page);
	reply('Login or Register', 'Welcome bob!');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('bob');
	await page.evaluate(() => (window.playtakSession ? window.playtakSession.hideLanding() : hideElement('landing')));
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
