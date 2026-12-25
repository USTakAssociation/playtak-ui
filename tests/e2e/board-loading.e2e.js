/**
 * Each board's resources are fetched only for a player on that board: the 3D board's code (three.js and
 * the ECS) only in 3D, PTN Ninja only in 2D. The sounds wait until they play.
 */

import {test, expect}from '@playwright/test';

async function open(page, board2D){
	const urls = [];
	page.on('request', (r) => urls.push(r.url()));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.addInitScript((board2D) => localStorage.setItem('playtak.settings', JSON.stringify({version: 1, values: {board2D}})), board2D);
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	return urls;
}

test('the 3D board fetches no PTN Ninja, and no sound before it plays', async({page}) => {
	const urls = await open(page, false);
	expect(urls.filter((u) => /board-3d/.test(u))).toHaveLength(1);
	expect(urls.filter((u) => /ptn\.ninja|\/audio\//.test(u))).toEqual([]);
});

test('the 2D board fetches no 3D code, until switched to 3D', async({page}) => {
	const urls = await open(page, true);
	expect(urls.filter((u) => /ptn\.ninja/.test(u)).length).toBeGreaterThan(0);
	expect(urls.filter((u) => /board-3d|\/audio\//.test(u))).toEqual([]);
	await page.evaluate(() => setBoardMode('3d'));
	expect(urls.filter((u) => /board-3d/.test(u))).toHaveLength(1);
});
