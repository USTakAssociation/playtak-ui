/**
 * The game panel's download link: a click puts the game's PTN in the link and names the file after
 * the players and the time.
 */

import {test, expect}from '@playwright/test';

test('the download link carries the PTN and a file name', async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await page.evaluate(() => downloadNotation('download_notation'));
	const link = page.locator('#download_notation');
	await expect(link).toHaveAttribute('download', /^.+ vs .+ \d{4}\.\d+\.\d+ \d+\.\d\d\.ptn$/);
	const href = await link.getAttribute('href');
	expect(href.startsWith('data:text/plain;charset=utf-8,')).toBe(true);
	expect(decodeURIComponent(href.split(',')[1])).toContain('[Site "PlayTak.com"]');
});
