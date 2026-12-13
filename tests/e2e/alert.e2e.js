/**
 * The alert bar at the foot of the page: notify(type, message) shows the message in the type's color
 * for about seven seconds, a new one takes its place and starts the time again, and × closes it.
 */

import {test, expect}from '@playwright/test';

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
});

const bar = (page) => page.locator('#alert');
const colors = (page) => bar(page).evaluate((el) => [...el.classList].filter((c) => /^alert-(success|info|warning|danger)$/.test(c)));

test('a message shows in its color, a new one replaces it, and it goes after about seven seconds', async({page}) => {
	await page.evaluate(() => notify('danger', 'Something went wrong'));
	await expect(bar(page)).toBeVisible();
	await expect(page.locator('#alert-text')).toHaveText('Something went wrong');
	expect(await colors(page)).toEqual(['alert-danger']);

	await page.waitForTimeout(3000);
	await page.evaluate(() => notify('success', 'All done'));
	await expect(page.locator('#alert-text')).toHaveText('All done');
	expect(await colors(page)).toEqual(['alert-success']);
	// the time starts again with the new message
	await page.waitForTimeout(6000);
	await expect(bar(page)).toBeVisible();
	await expect(bar(page)).toBeHidden({timeout: 3000});
});

test('× closes it, and the next message still shows', async({page}) => {
	await page.evaluate(() => notify('info', 'Hello'));
	await expect(bar(page)).toBeVisible();
	await page.locator('#alert .close').click();
	await expect(bar(page)).toBeHidden();
	// before, × took the bar off the page for good, so no message showed again until a reload
	await page.evaluate(() => notify('warning', 'Again'));
	await expect(bar(page)).toBeVisible();
	await expect(page.locator('#alert-text')).toHaveText('Again');
	expect(await colors(page)).toEqual(['alert-warning']);
});
