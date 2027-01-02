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
	// logged in, so New Game has its seek tab
	await page.evaluate(() => {sessionStore.status = 'in';});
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

test('logged out, New Game has only the scratch board and loading, and the settings no Account tab', async({page}) => {
	await page.evaluate(() => {sessionStore.status = 'out';});
	await page.evaluate(() => showDialog('creategamemodal'));
	await expect(page.locator('#creategamemodal.show')).toBeVisible();
	const tabs = (id) => page.locator(`#${id} .nav-tabs .nav-link`).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
	expect(await tabs('creategamemodal')).toEqual(['#play-scratch', '#load-game']);
	await expect(page.locator('#creategamemodal .nav-link.active')).toHaveAttribute('href', '#play-scratch');
	await page.evaluate(() => hideDialog('creategamemodal'));
	await page.evaluate(() => toggleSettingsDrawer());
	expect(await tabs('settings-drawer')).toEqual(['#board', '#interface']);
	// a guest has no password to change either; a player has
	await page.evaluate(() => {Object.assign(sessionStore, {status: 'in', name: 'Guest3'});});
	expect(await tabs('settings-drawer')).toEqual(['#board', '#interface']);
	await page.evaluate(() => {sessionStore.name = 'bob';});
	expect(await tabs('settings-drawer')).toEqual(['#board', '#interface', '#account']);
	expect(await tabs('creategamemodal')).toEqual(['#create-game', '#play-scratch', '#load-game']);
});
