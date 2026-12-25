/**
 * The Content Security Policy the build puts in index.html (vite.config.js): the app runs under it without a
 * single violation, its own inline analytics snippets included, and script it didn't write is blocked.
 */

import {test, expect}from '@playwright/test';

// every violation the page reports, from before its first script
async function watch(page){
	await page.addInitScript(() => {
		window.cspViolations = [];
		document.addEventListener('securitypolicyviolation', (e) => {
			window.cspViolations.push(`${e.effectiveDirective} blocked ${e.blockedURI || 'inline'} (${e.sourceFile}:${e.lineNumber})`);
		});
	});
	// the world outside, and the API, answer nothing: the policy is checked before a request goes out
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.route(/localhost:9998/, (r) => r.fulfill({json: {}}));
	await page.routeWebSocket(/.*/, () => {});
}
const violations = (page) => page.evaluate(() => window.cspViolations);

test('the built page carries the policy, with the inline snippets\' hashes', async({page}) => {
	await watch(page);
	await page.goto('/');
	const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
	expect(policy).toContain("object-src 'none'");
	expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/);
	expect(policy.match(/'sha256-[^']+'/g)?.length).toBeGreaterThan(0);
	// the inline analytics snippets ran
	expect(await page.evaluate(() => Array.isArray(window.dataLayer) && typeof window.NREUM === 'object')).toBe(true);
});

test('the landing page, the board and every page load without a violation', async({page}) => {
	await watch(page);
	await page.goto('/');
	await expect(page.locator('#landing')).toBeVisible();
	await page.evaluate(() => localStorage.setItem('disable-landing', 'true'));
	await page.goto('/');
	await expect(page.locator('#gamecanvas')).toBeVisible();
	for(const path of ['/ratings', '/games', '/events']){
		await page.goto(path);
		await page.waitForLoadState('networkidle');
	}
	expect(await violations(page)).toEqual([]);
});

test('script the app didn\'t write doesn\'t run: inline, a javascript: link, or another site\'s', async({page}) => {
	await watch(page);
	await page.goto('/');
	await page.evaluate(() => {
		const inline = document.createElement('script');
		inline.textContent = 'window.injected = "inline"';
		document.body.append(inline);
		const other = document.createElement('script');
		other.src = 'https://evil.example/x.js';
		document.body.append(other);
		const link = document.createElement('a');
		link.href = 'javascript:window.injected = "link"';
		document.body.append(link);
		link.click();
	});
	await expect.poll(() => violations(page)).toHaveLength(3);
	expect(await page.evaluate(() => window.injected)).toBeUndefined();
});
