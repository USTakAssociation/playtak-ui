/**
 * Downloading the game: a file of the game's PTN, named after the players and the time.
 */

import {test, expect}from '@playwright/test';
import {readFile}from 'node:fs/promises';

test('the download is the PTN, with a file name', async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadNotation())]);
	expect(download.suggestedFilename()).toMatch(/^.+ vs .+ \d{4}\.\d+\.\d+ \d+\.\d\d\.ptn$/);
	expect(await readFile(await download.path(), 'utf8')).toContain('[Site "PlayTak.com"]');
});
