/**
 * A reconnect attempt that never opens: the server's port takes the connection but never answers the
 * WebSocket handshake, as when the route to the server stalls. After 5 seconds the page replaces the
 * attempt with a fresh one, instead of waiting on it until the browser fails it, which can take minutes.
 *
 * A real socket in a real browser, on real time, so it can be watched:
 *   pnpm exec playwright test tests/e2e/stuck-connect.e2e.js --headed
 * The first socket is played by the test; while stalled, new sockets go to a silent TCP server on a free
 * port, so a tak-server running locally on 9999 is never touched.
 */

import net from 'node:net';
import {test, expect}from '@playwright/test';

// the page's CSP lets sockets reach port 9999 only; the silent server is on another
test.use({bypassCSP: true});

let errors;
let sockets;
let sent;
let blackHole;
let stalled;
let port;

test.beforeAll(async() => {
	stalled = new Set();
	// takes the connection, never answers the handshake
	blackHole = net.createServer((s) => {
		stalled.add(s);
		s.on('close', () => stalled.delete(s));
	});
	await new Promise((resolve, reject) => blackHole.once('error', reject).listen(0, '127.0.0.1', resolve));
	port = blackHole.address().port;
});

test.afterAll(() => {
	for(const s of stalled){s.destroy();}
	return new Promise((resolve) => blackHole.close(resolve));
});

// the browser's own WebSocket, kept before routeWebSocket puts its mock in its place
function keepNative(){
	window.NativeWebSocket = window.WebSocket;
}
// while window.stallTo is set, the page's new sockets are real ones to there, not the test's mock
function stallable(){
	window.WebSocket = class extends window.WebSocket{
		constructor(url, protocols){
			if(window.stallTo){return new window.NativeWebSocket(window.stallTo, protocols);}
			super(url, protocols);
		}
	};
}
const stall = (page, on) => page.evaluate((url) => window.stallTo = url ?? undefined, on ? `ws://127.0.0.1:${port}/ws` : null);

test('a reconnect attempt that never opens is given up and tried again', async({page}) => {
	test.setTimeout(60000);
	errors = [];
	sockets = [];
	sent = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.route(/^http:\/\/localhost:\d+\/events$/, (r) => r.fulfill({json: {categories: [], data: []}}));
	await page.route(/^http:\/\/localhost:(3004|9998)\/v1\/ratings\/(\w+)$/, (r) => r.fulfill({json: {name: 'bob', rating: 1500}}));
	await page.addInitScript(keepNative);
	await page.routeWebSocket(/.*/, (ws) => {
		sockets.push(ws);
		ws.onMessage((m) => {sent.push(String(m).trim());});
	});
	// after routeWebSocket, whose own WebSocket would otherwise replace this one
	await page.addInitScript(stallable);
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof sessionStore === 'object');
	await expect.poll(() => sockets.length).toBe(1);
	await page.evaluate(() => sessionStore.landing = false);

	// a guest logs in
	sockets[0].send(Buffer.from('Login or Register'));
	await page.evaluate(() => sessionStore.guestLogIn());
	const logins = () => sent.filter((l) => l.startsWith('Login Guest')).length;
	await expect.poll(logins).toBe(1);
	sockets[0].send(Buffer.from('Welcome Guest3!'));
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest3');

	// the connection drops, and the reconnect stalls in the handshake
	await stall(page, true);
	await sockets[0].close();
	await expect(page.locator('#connection-banner')).toContainText('Connection lost.');
	const state = () => page.evaluate(() => takConnection.state);
	// the reconnect reaches the silent server and waits there: 0 is CONNECTING
	await expect.poll(() => stalled.size, {timeout: 10000}).toBe(1);
	expect(await state()).toBe(0);

	// the route comes back; within the 5 seconds the stuck attempt gets, a new one reaches the server
	await stall(page, false);
	await expect.poll(() => sockets.length, {timeout: 8000}).toBe(2);
	sockets[1].send(Buffer.from('Login or Register'));
	await expect.poll(logins).toBe(2);
	sockets[1].send(Buffer.from('Welcome Guest3!'));
	await expect(page.locator('#connection-banner')).toBeHidden();
	expect(errors).toEqual([]);
});
