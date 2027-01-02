/**
 * The app installs and opens offline: the manifest and its icons, and a service worker that serves the
 * page once the network is gone.
 */

import {test, expect}from '@playwright/test';

test.use({serviceWorkers: 'allow'});

test('the manifest names the app, starts at / in its own window, and its icons load', async({page, request}) => {
	await page.goto('/');
	const href = await page.locator('link[rel="manifest"]').getAttribute('href');
	const manifest = await (await request.get(href)).json();
	expect(manifest).toMatchObject({name: 'Play Tak', id: '/', start_url: '/', scope: '/', display: 'standalone'});
	expect(manifest.icons.map((i) => i.sizes + (i.purpose ? ' ' + i.purpose : ''))).toEqual(['192x192', '512x512', '512x512 maskable']);
	for(const icon of manifest.icons){expect((await request.get('/' + icon.src)).ok()).toBe(true);}
});

test('once the service worker has the page, it opens offline', async({page, context}) => {
	await page.goto('/');
	await page.evaluate(() => navigator.serviceWorker.ready);
	// the precache is filled before the worker activates; the reload puts the page under its control
	await page.reload();
	await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
	await context.setOffline(true);
	await page.reload();
	await expect(page.locator('.landing__logo')).toBeVisible();
	await page.goto('/some/route');
	await expect(page.locator('.landing__logo')).toBeVisible();
});
