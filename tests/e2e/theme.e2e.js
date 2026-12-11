/**
 * The dark mode switch: the page's theme and the 3D board's background follow it, and it is there next visit.
 */

import {test, expect}from '@playwright/test';

test('dark mode on and off, the board background with it, kept for the next visit', async({page}) => {
	await page.emulateMedia({colorScheme: 'light'});
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	const look = () => page.evaluate(() => [document.body.classList.contains('dark-theme'), boardProbe.look().background.toString(16)]);
	expect(await look()).toEqual([false, 'dddddd']);

	await page.evaluate(() => (window.playtakSession ? playtakSession.hideLanding() : hideElement('landing')));
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('#settings-drawer .nav-link[href="#interface"]').click();
	await page.locator('#dark-mode').check();
	expect(await look()).toEqual([true, '453a3a']);

	await page.reload();
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	expect(await look()).toEqual([true, '453a3a']);

	await page.evaluate(() => (window.playtakSession ? playtakSession.hideLanding() : hideElement('landing')));
	await page.evaluate(() => toggleSettingsDrawer());
	await page.locator('#settings-drawer .nav-link[href="#interface"]').click();
	await page.locator('#dark-mode').uncheck();
	expect(await look()).toEqual([false, 'dddddd']);
});
