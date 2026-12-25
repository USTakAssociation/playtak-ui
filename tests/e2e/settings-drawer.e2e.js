/**
 * The settings drawer's controls reach the board: a choice in the drawer is saved and drawn.
 */

import {test, expect}from '@playwright/test';

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	await page.evaluate(() => {
		sessionStore.landing = false;
		toggleSettingsDrawer();
	});
});

test('a piece style chosen from its menu is saved, labelled and drawn', async({page}) => {
	await page.locator('#white_piece_select').click();
	await page.locator('#white_white_marble_piece').click();
	await expect(page.locator('#white_piece_select')).toHaveText('White Marble');
	await expect(page.locator('#white_white_marble_piece')).toHaveClass(/active/);
	expect(await page.evaluate(() => [playtakSettings.get('pieceStyleWhite'), boardProbe.look().whitePieces]))
		.toEqual(['white_marble', 'white_marble']);
});

test('a preset overlay brings its colors to the pickers and the board', async({page}) => {
	await page.locator('summary', {hasText: 'Board'}).click();
	await page.locator('#overlay_select').click();
	await page.locator('#nok_overlay').click();
	await expect(page.locator('#overlay_select')).toHaveText('Nok');
	await expect(page.locator('#borderColor')).toHaveValue('#692106');
	expect(await page.evaluate(() => boardProbe.look().border)).toBe('#692106');
});

test('a slider moves the board and shows its value', async({page}) => {
	await page.locator('#piece-size-slider').fill('70');
	await expect(page.locator('#piece-size-display')).toHaveText('70');
	expect(await page.evaluate(() => [boardProbe.look().pieceSize, playtakSettings.get('pieceSize')])).toEqual([70, 70]);
});

test('an open group stays open after a reload', async({page}) => {
	await page.locator('summary', {hasText: 'Performance'}).click();
	// details fires toggle a moment after the click
	await expect.poll(() => page.evaluate(() => playtakSettings.get('settingsGroups').performance)).toBe(true);
	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	expect(await page.evaluate(() => [...document.querySelectorAll('.settings-group')].map((g) => g.open)))
		.toEqual([true, false, false, false, false, true]);
});

test('the 2D/3D switch changes the board and the settings shown', async({page}) => {
	await page.locator('#board-mode-2d').click();
	await expect(page.locator('[id="2d-settings"]')).toBeVisible();
	await expect(page.locator('[id="3d-settings"]')).toBeHidden();
	await expect(page.locator('#board-mode-2d')).toHaveAttribute('aria-pressed', 'true');
	expect(await page.evaluate(() => [is2DBoard, playtakSettings.get('board2D')])).toEqual([true, true]);
});
