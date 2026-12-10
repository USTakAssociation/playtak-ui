/**
 * Today's look of the parts that move to Vue first: the chat panel, its menu on
 * a player's name, and two dialogs (one of form controls, one of tabs), in the
 * light and dark themes. Each Vue replacement must match these pictures.
 */

import {test, expect}from '@playwright/test';

let socket;

test.use({timezoneId: 'UTC', colorScheme: 'light'});

for(const theme of ['light', 'dark']){
	test.describe(`${theme} theme`, () => {
		test.beforeEach(async({page}) => {
			await page.clock.setFixedTime(new Date('2026-12-08T12:34:00Z'));
			if(theme === 'dark'){
				await page.addInitScript(() => localStorage.setItem('theme', 'dark-theme'));
			}
			await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
			await page.routeWebSocket(/.*/, (ws) => {
				socket = ws;
				ws.onMessage((m) => {
					if(String(m).startsWith('Login Guest')){reply('Welcome Guest1!', 'Online 3');}
				});
			});
			await page.goto('/');
			await page.waitForFunction(() => typeof server === 'object' && typeof board === 'object');
			await expect.poll(() => socket).toBeTruthy();
			await page.evaluate(() => hideElement('landing'));
			await page.evaluate(() => server.guestlogin());
			await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
		});

		test('chat', async({page}) => {
			reply(
				'Shout <alice> hello everyone',
				'Shout <bob> a **bold** move, some `code` and https://playtak.com',
				'Tell <carol> good game',
				'Shout <alice> see you'
			);
			await expect(page.locator('#room_divs')).toContainText('see you');
			await page.evaluate(() => chathandler.selectRoom('global-'));
			await expect(page.locator('#cmenu')).toHaveScreenshot(`chat-${theme}.png`);

			await page.locator('#room_divs .context-player').first().click();
			await expect(page.getByRole('menu')).toHaveScreenshot(`chat-menu-${theme}.png`);
		});

		test.describe('settings drawer', () => {
			// tall enough that the whole drawer shows without scrolling inside it
			test.use({viewport: {width: 1280, height: 3200}});

			test.beforeEach(async({page}) => {
				await page.evaluate(() => toggleSettingsDrawer());
				await expect(page.locator('#settings-drawer')).toBeVisible();
			});

			test('3D board, every group open', async({page}) => {
				await page.evaluate(() => {
					for(const group of document.querySelectorAll('.settings-group')){group.open = true;}
				});
				await expect(page.locator('#settings-drawer')).toHaveScreenshot(`settings-3d-${theme}.png`);
			});

			test('a style menu open', async({page}) => {
				await page.locator('#white_piece_select').click();
				await expect(page.locator('#white_piece_options')).toBeVisible();
				await expect(page.locator('#settings-drawer')).toHaveScreenshot(`settings-piece-menu-${theme}.png`);
			});

			test('2D board', async({page}) => {
				await page.evaluate(() => setBoardMode('2d'));
				await expect(page.locator('[id="2d-settings"]')).toBeVisible();
				await expect(page.locator('#settings-drawer')).toHaveScreenshot(`settings-2d-${theme}.png`);
			});

			for(const tab of ['interface', 'account']){
				test(`${tab} tab`, async({page}) => {
					await page.locator(`a[href="#${tab}"]`).click();
					await expect(page.locator(`#${tab}.show`)).toBeVisible();
					// off the tab, so its tooltip is not in the picture
					await page.mouse.move(1000, 1000);
					await expect(page.locator('.tooltip')).toHaveCount(0);
					await expect(page.locator('#settings-drawer')).toHaveScreenshot(`settings-${tab}-${theme}.png`);
				});
			}
		});

		for(const dialog of ['creategamemodal', 'help-modal']){
			test(`dialog ${dialog}`, async({page}) => {
				await page.evaluate((id) => $('#' + id).modal('show'), dialog);
				await expect(page.locator(`#${dialog}.show`)).toBeVisible();
				await expect(page.locator(`#${dialog} .modal-content`)).toHaveScreenshot(`${dialog}-${theme}.png`);
			});
		}
	});
}

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}
