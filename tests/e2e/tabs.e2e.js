/**
 * The tabs in the new game and help dialogs: a click shows its pane and marks its tab, leaves the
 * address alone, and the dialog opens again on the tab it was closed on.
 */

import {test, expect}from '@playwright/test';

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
});

// the tab marked, what it says of itself, and the panes shown
async function state(page, dialog){
	// past the fade
	await page.waitForTimeout(300);
	return page.evaluate((id) => {
		const box = document.getElementById(id);
		const links = [...box.querySelectorAll('.nav-tabs .nav-link')];
		return [
			links.filter((a) => a.classList.contains('active')).map((a) => a.getAttribute('href')).join(),
			links.map((a) => a.getAttribute('aria-selected')).join(),
			[...box.querySelectorAll('.tab-pane')].filter((p) => p.matches('.show.active')).map((p) => p.id).join(),
			location.hash
		];
	}, dialog);
}

for(const [dialog, tabs] of [
	['creategamemodal', ['play-scratch', 'load-game', 'create-game']],
	['help-modal', ['help-rules', 'help-controls', 'help-info']]
]){
	test(dialog, async({page}) => {
		await page.evaluate((id) => showDialog(id), dialog);
		await expect(page.locator(`#${dialog}.show`)).toBeVisible();
		const seen = [await state(page, dialog)];
		for(const tab of tabs){
			await page.locator(`#${dialog} a[href="#${tab}"]`).click();
			seen.push(await state(page, dialog));
		}
		// again on the second tab, closed and opened
		await page.locator(`#${dialog} a[href="#${tabs[0]}"]`).click();
		await state(page, dialog);
		await page.evaluate((id) => hideDialog(id), dialog);
		await expect(page.locator(`#${dialog}`)).toBeHidden();
		await page.evaluate((id) => showDialog(id), dialog);
		await expect(page.locator(`#${dialog}.show`)).toBeVisible();
		seen.push(await state(page, dialog));

		const first = tabs[2];
		const marks = (on) => [first, ...tabs.slice(0, 2)].map((t) => String(t === on)).join();
		expect(seen).toEqual([
			[`#${first}`, marks(first), first, ''],
			...tabs.map((t) => [`#${t}`, marks(t), t, '']),
			[`#${tabs[0]}`, marks(tabs[0]), tabs[0], '']
		]);
	});
}
