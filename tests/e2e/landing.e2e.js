/**
 * The landing page: what shows for a new visitor and for one who has logged in before, its sign-up,
 * log-in and password reset forms with what they send and what the server's answers show, playing
 * as a guest or on a scratch board, and the events list with its filters.
 *
 * The test plays the server's part.
 */

import {test, expect}from '@playwright/test';

let errors;
let socket;
let sent;
// what the fake server answers to each line the client sends: (line, reply) => void
let respond;

const EVENTS = {
	categories: ['All', 'Tournament', 'Casual Event'],
	data: [
		{name: 'Winter Open', category: 'Tournament', start_date: '2027-01-10', end_date: '2027-01-20', details: 'https://example.com/open', registration: 'https://example.com/open/register', standings: ''},
		{name: 'Friday Blitz', category: 'Casual Event', start_date: '2027-01-15', end_date: '', details: 'https://example.com/blitz', registration: '', standings: ''},
		{name: 'Spring League', category: 'Tournament', start_date: '', end_date: '', details: '', registration: '', standings: 'https://example.com/league/standings'}
	]
};

async function load(page, {storage = {}, events = EVENTS} = {}){
	errors = [];
	sent = [];
	respond = () => {};
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	// the local API; 3004 was the old Node API's port, which the build these tests were recorded on called
	await page.route(/^http:\/\/localhost:(3004|9998)\/events$/, (r) => (events ? r.fulfill({json: events}) : r.fulfill({status: 500, body: 'no'})));
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			const line = String(m).trim();
			sent.push(line);
			respond(line, reply);
		});
	});
	if(Object.keys(storage).length){
		await page.addInitScript((s) => {
			// only in the page itself, and only on its first load
			if(window !== top || sessionStorage.getItem('seeded')){return;}
			for(const [k, v] of Object.entries(s)){localStorage.setItem(k, v);}
			sessionStorage.setItem('seeded', '1');
		}, storage);
	}
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
}

test.afterEach(() => {
	expect(errors).toEqual([]);
});

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

const PARTS = ['landing', 'loading', 'hero-actions', 'play-button', 'signup-button', 'landing-login-button', 'action-links', 'sign-up', 'landing-login', 'login-error', 'forgot-password', 'send-token', 'reset-password', 'close-events', 'loading-events'];
// the parts of the page that show
async function showing(page){
	const out = [];
	for(const id of PARTS){
		if(await page.locator(`#${id}`).isVisible()){out.push(id);}
	}
	return out;
}
const lines = (prefix) => sent.filter((l) => l.startsWith(prefix));
const alertText = (page) => page.evaluate(() => document.querySelector('#alert-text')?.textContent ?? '');
// the hero, with the mouse on the logo so that no help text shows
const hero = (page) => page.locator('.landing__hero');
async function shot(page, name){
	await page.locator('.landing__logo').hover();
	await expect(page.locator('.tooltip')).toHaveCount(0);
	await expect(hero(page)).toHaveScreenshot(name);
}

test('a new visitor sees the buttons to sign up, log in, play as a guest or on a scratch board', async({page}) => {
	await load(page);
	expect(await showing(page)).toEqual(['landing', 'hero-actions', 'signup-button', 'landing-login-button', 'action-links']);
	await shot(page, 'hero.png');
});

test('Play Scratch leaves the landing page for the board', async({page}) => {
	await load(page);
	await page.locator('#action-links').getByText('Play Scratch').click();
	expect(await showing(page)).toEqual([]);
});

test('signing up: the form, mismatched addresses, then the server\'s answers', async({page}) => {
	await load(page);
	await page.locator('#signup-button').click();
	expect(await showing(page)).toEqual(['landing', 'sign-up']);
	await shot(page, 'sign-up.png');

	// Cancel goes back
	await page.locator('#sign-up button', {hasText: 'Cancel'}).click();
	expect(await showing(page)).toEqual(['landing', 'hero-actions', 'signup-button', 'landing-login-button', 'action-links']);

	await page.locator('#signup-button').click();
	await page.locator('#register-username').fill('newbie');
	await page.locator('#register-email').fill('a@example.com');
	await page.locator('#retype-register-email').fill('b@example.com');
	await page.locator('#sign-up button', {hasText: 'Sign up'}).click();
	await expect.poll(() => alertText(page)).toBe('Email addresses don\'t match');
	expect(await showing(page)).toEqual(['landing', 'sign-up']);
	expect(lines('Register')).toEqual([]);

	await page.locator('#retype-register-email').fill('a@example.com');
	await page.locator('#sign-up button', {hasText: 'Sign up'}).click();
	await expect.poll(() => lines('Register')).toEqual(['Register newbie a@example.com']);
	expect(await showing(page)).toEqual(['landing', 'loading']);

	reply('Registration Error: Name already taken');
	await expect.poll(() => alertText(page)).toBe('Registration Error: Name already taken');
	expect(await showing(page)).toEqual(['landing', 'sign-up']);

	await page.locator('#sign-up button', {hasText: 'Sign up'}).click();
	await expect.poll(() => lines('Register').length).toBe(2);
	reply('Registered newbie. Check your email for the password');
	await expect.poll(() => alertText(page)).toBe('You\'re registered! Check mail for password');
	expect(await showing(page)).toEqual(['landing', 'landing-login']);
});

test('logging in: a wrong password, then in, kept logged in', async({page}) => {
	await load(page);
	await page.locator('#landing-login-button').click();
	expect(await showing(page)).toEqual(['landing', 'landing-login']);

	await page.locator('#login-username').fill('bob');
	await page.locator('#login-pwd').fill('secret');
	await page.locator('#keeploggedin').check();
	await page.locator('#landing-login button', {hasText: 'Log In'}).click();
	await expect.poll(() => lines('Login')).toEqual(['Login bob secret']);
	expect(sent).toContain('Protocol 4');

	reply('Wrong password');
	await expect(page.locator('#login-error')).toBeVisible();
	expect(await showing(page)).toEqual(['landing', 'landing-login', 'login-error']);
	await shot(page, 'login-error.png');

	await page.locator('#landing-login button', {hasText: 'Log In'}).click();
	await expect.poll(() => lines('Login').length).toBe(2);
	reply('Welcome bob!');
	await expect.poll(() => alertText(page)).toBe('You\'re logged in, bob!');
	expect(await showing(page)).toEqual([]);
	await expect.poll(() => page.evaluate(() => [localStorage.keeploggedin, localStorage.usr, localStorage.token, localStorage.isLoggedIn])).toEqual(['true', 'bob', 'secret', 'true']);
});

test('the log-in form: Cancel goes back, and its look', async({page}) => {
	await load(page);
	await page.locator('#landing-login-button').click();
	await shot(page, 'login.png');
	await page.locator('#landing-login button', {hasText: 'Cancel'}).click();
	expect(await showing(page)).toEqual(['landing', 'hero-actions', 'signup-button', 'landing-login-button', 'action-links']);
});

test('an authentication failure forgets the kept log-in', async({page}) => {
	await load(page, {storage: {keeploggedin: 'true', usr: 'bob', token: 'old'}});
	await expect.poll(() => socket).toBeTruthy();
	reply('Authentication failure');
	await expect.poll(() => alertText(page)).toBe('Authentication failure');
	expect(await page.evaluate(() => [localStorage.keeploggedin, localStorage.usr, localStorage.token])).toEqual([undefined, undefined, undefined]);
	// the error is in the log-in form, which is not open
	expect(await showing(page)).toEqual(['landing', 'hero-actions', 'signup-button', 'landing-login-button', 'action-links']);
	await page.locator('#landing-login-button').click();
	expect(await showing(page)).toEqual(['landing', 'landing-login', 'login-error']);
});

test('playing as a guest', async({page}) => {
	await load(page);
	await page.locator('#action-links').getByText('Play as Guest').click();
	await expect.poll(() => lines('Login')).toHaveLength(1);
	expect(lines('Login')[0]).toMatch(/^Login Guest \w+$/);
	reply('Welcome Guest12!');
	await expect.poll(() => alertText(page)).toBe('You\'re logged in, Guest12!');
	expect(await showing(page)).toEqual([]);
	expect(await page.evaluate(() => localStorage.isLoggedIn)).toBe('true');
});

test('a forgotten password: the token, then the new password', async({page}) => {
	await load(page);
	await page.locator('#landing-login-button').click();
	await page.getByText('Forgot password?').click();
	expect(await showing(page)).toEqual(['landing', 'forgot-password', 'send-token']);
	await shot(page, 'send-token.png');

	// Cancel goes back to logging in
	await page.locator('#send-token button', {hasText: 'Cancel'}).click();
	expect(await showing(page)).toEqual(['landing', 'landing-login']);
	await page.getByText('Forgot password?').click();

	await page.locator('#resettoken-username').fill('bob');
	await page.locator('#resettoken-email').fill('bob@example.com');
	await page.locator('#send-token button', {hasText: 'Send token'}).click();
	await expect.poll(() => lines('SendResetToken')).toEqual(['SendResetToken bob bob@example.com']);
	// the reset part keeps its place, but nothing in it shows
	expect(await showing(page)).toEqual(['landing', 'loading']);

	reply('Reset Token Error: No such user');
	await expect.poll(() => alertText(page)).toBe('Reset Token Error: No such user');
	expect(await showing(page)).toEqual(['landing', 'forgot-password', 'send-token']);

	await page.locator('#send-token button', {hasText: 'Send token'}).click();
	await expect.poll(() => lines('SendResetToken').length).toBe(2);
	reply('Reset token sent');
	await expect(page.locator('#reset-password')).toBeVisible();
	expect(await showing(page)).toEqual(['landing', 'forgot-password', 'reset-password']);
	await shot(page, 'reset-password.png');

	await page.locator('#resetpwd-username').fill('bob');
	await page.locator('#resetpwd-token').fill('t0k3n');
	await page.locator('#reset-new-pwd').fill('one');
	await page.locator('#reset-retype-new-pwd').fill('two');
	await page.locator('#reset-password button', {hasText: 'Reset password'}).click();
	await expect.poll(() => alertText(page)).toBe('Passwords don\'t match');
	expect(lines('ResetPassword')).toEqual([]);

	await page.locator('#reset-retype-new-pwd').fill('one');
	await page.locator('#reset-password button', {hasText: 'Reset password'}).click();
	await expect.poll(() => lines('ResetPassword')).toEqual(['ResetPassword bob t0k3n one']);
	reply('Wrong token');
	await expect.poll(() => alertText(page)).toBe('Wrong token. Try again');

	reply('Password is changed');
	await expect.poll(() => alertText(page)).toBe('Password changed. Login with your new password.');
	expect(await showing(page)).toEqual(['landing', 'landing-login']);
});

test('one who has logged in before sees Play, and the close button on the events', async({page}) => {
	await load(page, {storage: {isLoggedIn: 'true', usr: 'bob'}});
	await expect.poll(() => showing(page)).toEqual(['landing', 'hero-actions', 'play-button']);
	await shot(page, 'returning.png');
	// Welcome keeps them on the landing page
	await expect.poll(() => socket).toBeTruthy();
	reply('Welcome bob!');
	await expect.poll(() => alertText(page)).toBe('You\'re logged in, bob!');
	expect(await showing(page)).toEqual(['landing', 'hero-actions', 'play-button', 'close-events']);
	await page.locator('#play-button').click();
	expect(await showing(page)).toEqual([]);
});

test('with Hide landing on, one who has logged in before goes straight to the board', async({page}) => {
	const settings = await (async() => {
		await load(page);
		return page.evaluate(() => {
			playtakSettings.set('hideLanding', true);
			return Object.fromEntries(Object.entries(localStorage));
		});
	})();
	const fresh = await page.context().newPage();
	await load(fresh, {storage: {...settings, usr: 'bob'}});
	expect(await showing(fresh)).toEqual([]);
});

test('a guest who reloads stays on the landing page, logged back in as the same guest', async({page}) => {
	await load(page, {storage: {isLoggedIn: 'true', guesttoken: 'oldtoken', guesttokendecay: String(Date.now() + 3600 * 1000)}});
	await expect.poll(() => socket).toBeTruthy();
	reply('Login or Register');
	await expect.poll(() => lines('Login')).toEqual(['Login Guest oldtoken']);
	reply('Welcome Guest3!');
	await expect.poll(() => alertText(page)).toBe('You\'re logged in, Guest3!');
	expect(await showing(page)).toEqual(['landing', 'hero-actions', 'play-button', 'close-events']);
});

test('with Hide landing on, a guest who reloads goes straight to the board', async({page}) => {
	const settings = await (async() => {
		await load(page);
		return page.evaluate(() => {
			playtakSettings.set('hideLanding', true);
			return Object.fromEntries(Object.entries(localStorage));
		});
	})();
	const fresh = await page.context().newPage();
	await load(fresh, {storage: {...settings, isLoggedIn: 'true', guesttoken: 'oldtoken', guesttokendecay: String(Date.now() + 3600 * 1000)}});
	expect(await showing(fresh)).toEqual([]);
});

test('logging out shows the landing page as for a new visitor', async({page}) => {
	await load(page);
	await page.locator('#action-links').getByText('Play as Guest').click();
	await expect.poll(() => lines('Login')).toHaveLength(1);
	reply('Welcome Guest12!');
	await expect.poll(() => showing(page)).toEqual([]);
	await page.locator('#logout-button').click();
	expect(await showing(page)).toEqual(['landing', 'hero-actions', 'signup-button', 'landing-login-button', 'action-links']);
});

test('the events: each with its dates and links, filtered by kind', async({page}) => {
	await load(page);
	const rows = page.locator('#event-data tr');
	await expect(rows).toHaveCount(3);
	// each row: the name in bold, the dates, the links' text and where they go, in a new tab
	const table = () => rows.evaluateAll((trs) => trs.filter((tr) => tr.offsetParent).map((tr) => [
		tr.cells[0].querySelector('b')?.textContent, tr.cells[1].textContent.trim(), tr.cells[2].textContent.trim(),
		[...tr.cells[2].querySelectorAll('a')].map((a) => `${a.getAttribute('href')} ${a.target}`)
	]));
	expect(await table()).toEqual([
		['Winter Open', '2027-01-10 - 2027-01-20', 'Details | Registration', ['https://example.com/open _blank', 'https://example.com/open/register _blank']],
		['Friday Blitz', '2027-01-15', 'Details', ['https://example.com/blitz _blank']],
		// before, a leading "| " when the first link was missing
		['Spring League', 'TBD', 'Standings', ['https://example.com/league/standings _blank']]
	]);
	const buttons = () => page.locator('#filter-buttons button').evaluateAll((bs) => bs.map((b) => [b.textContent, b.className]));
	// the chosen one filled; before, the others turned grey after the first click
	expect(await buttons()).toEqual([['All', 'btn btn-primary btn-pill'], ['Tournament', 'btn btn-pill'], ['Casual Event', 'btn btn-pill']]);
	expect(await showing(page)).not.toContain('loading-events');
	await page.locator('#events').scrollIntoViewIfNeeded();
	await expect(page.locator('#events')).toHaveScreenshot('events.png');

	await page.locator('#filter-buttons button', {hasText: 'Tournament'}).click();
	expect((await table()).map((r) => r[0])).toEqual(['Winter Open', 'Spring League']);
	expect(await buttons()).toEqual([['All', 'btn btn-pill'], ['Tournament', 'btn btn-primary btn-pill'], ['Casual Event', 'btn btn-pill']]);
	await page.locator('#filter-buttons button', {hasText: 'Casual Event'}).click();
	expect((await table()).map((r) => r[0])).toEqual(['Friday Blitz']);
	await expect(page.locator('#events')).toHaveScreenshot('events-filtered.png');
	await page.locator('#filter-buttons button', {hasText: 'All'}).click();
	expect(await table()).toHaveLength(3);
	expect(await buttons()).toEqual([['All', 'btn btn-primary btn-pill'], ['Tournament', 'btn btn-pill'], ['Casual Event', 'btn btn-pill']]);
});

test('the events failing to load leaves an empty list and no spinner', async({page}) => {
	await load(page, {events: null});
	errors.length = 0;
	await expect(page.locator('#loading-events')).toBeHidden();
	await expect(page.locator('#event-data tr')).toHaveCount(0);
	await expect(page.locator('#filter-buttons button')).toHaveCount(0);
});

test('the header\'s Events link opens the events on their own page, not the landing page', async({page}) => {
	await load(page);
	await page.locator('#action-links').getByText('Play Scratch').click();
	expect(await showing(page)).toEqual([]);
	await expect(page.locator('#events')).not.toBeInViewport();
	await page.locator('#events-button').click();
	await expect(page).toHaveURL(/\/events$/);
	await expect(page.locator('#events')).toBeInViewport();
	expect(await showing(page)).not.toContain('landing');
});

test('the loading icons move', async({page}) => {
	await load(page);
	// both on the page at once: the animation is keyed on classes, not ids
	const moving = await page.evaluate(() => ['#loading', '#loading-events'].map((id) => [...document.querySelectorAll(`${id} svg g`)].some((el) => getComputedStyle(el).animationName !== 'none')));
	expect(moving).toEqual([true, true]);
});

test('in dark mode the page takes the dark colors, the logo and board pictures with it', async({page}) => {
	await load(page, {storage: {theme: 'dark-theme'}});
	await shot(page, 'hero-dark.png');
	await page.locator('#landing-login-button').click();
	await shot(page, 'login-dark.png');
	await expect(page.locator('#event-data tr')).toHaveCount(3);
	await page.locator('#events').scrollIntoViewIfNeeded();
	await expect(page.locator('#events')).toHaveScreenshot('events-dark.png');
	await page.locator('.landing__footer').scrollIntoViewIfNeeded();
	await expect(page.locator('.landing__footer')).toHaveScreenshot('footer-dark.png');
});
