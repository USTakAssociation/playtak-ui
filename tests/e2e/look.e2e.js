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
			await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
			await expect.poll(() => socket).toBeTruthy();
			await page.evaluate(() => sessionStore.landing = false);
			await page.evaluate(() => sessionStore.guestLogIn());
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
			await page.evaluate(() => chatStore.selectRoom('global-'));
			await expect(page.locator('#chat-drawer')).toHaveScreenshot(`chat-${theme}.png`);

			await page.locator('#room_divs .chat__name').first().click();
			await expect(page.getByRole('menu')).toHaveScreenshot(`chat-menu-${theme}.png`);
		});

		test.describe('lobby', () => {
			test.beforeEach(async({page}) => {
				// a fixed rating per player, so the arrows against your own rating hold still
				await page.evaluate(() => {
					window.fetch = async(url) => {
						const name = /\/v1\/ratings\/([^/?]+)/.exec(String(url))?.[1] ?? '';
						return {ok: true, status: 200, headers: new Headers(), json: async() => ({name, rating: 1000 + 100.5 * name.length})};
					};
				});
				// logged in under a name: guests see no rating arrows
				reply('Welcome tester!');
				await expect.poll(() => page.evaluate(() => server.myname)).toBe('tester');
				reply(
					// Seek new id player size time increment scales color komi pieces caps unrated tournament trigger amount opponent bot opening
					'Seek new 1 alice 5 600 30 0 W 0 21 1 0 0 0 0 0 0 0',
					'Seek new 2 bobbyfisher 6 900 10 1 A 4 32 1 1 0 20 300 0 0 1',
					'Seek new 3 carol 4 300 0 0 B 0 15 0 0 1 0 0 tester 0 0',
					'Seek new 4 al 5 600 30 0 A 3 21 1 0 0 0 0 0 0 0',
					'Seek new 5 tester 5 600 30 0 A 0 21 1 0 0 0 0 0 0 0',
					'Seek new 6 TakBot 5 600 30 0 A 0 21 1 0 0 0 0 0 1 0',
					// to someone else: not listed
					'Seek new 7 dave 5 600 30 0 A 0 21 1 0 0 0 0 erin 0 0',
					// GameList Add id white black size time increment scales komi pieces caps unrated tournament trigger amount opening
					'GameList Add 12 alice bobbyfisher 5 600 30 0 0 21 1 0 0 0 0 0',
					'GameList Add 13 carol TakBot 6 900 10 1 4 30 1 0 1 20 300 1',
					'OnlinePlayers ["alice","bobbyfisher","tester","carol"]'
				);
				await expect(page.locator('#seeklist tr')).toHaveCount(5);
				await expect(page.locator('#gamelist tr')).toHaveCount(2);
			});

			test('counts in the header', async({page}) => {
				// players' seeks, then bots'; the badge is marked while a seek is aimed at you
				await expect(page.locator('#seekcount')).toHaveText('5');
				await expect(page.locator('#seekcount')).toHaveClass('app-header__count app-header__count--players app-header__count--private');
				await expect(page.locator('#seekcountbot')).toHaveText('1');
				await expect(page.locator('#gamecount')).toHaveText('2');
				await expect(page.locator('#onlineplayersbadge')).toHaveText('4');
			});

			for(const dialog of ['joingame-modal', 'watchgame-modal', 'online-players-modal']){
				test(`dialog ${dialog}`, async({page}) => {
					await page.evaluate((id) => showDialog(id), dialog);
					await expect(page.locator(`#${dialog}.show`)).toBeVisible();
					await expect(page.locator(`#${dialog} .modal-content`)).toHaveScreenshot(`${dialog}-${theme}.png`);
				});
			}
		});

		test.describe('game panel', () => {
			// off every control, so no hover look or tooltip is in the picture
			const panel = async(page, name) => {
				await page.mouse.move(0, 0);
				await expect(page.locator('.tooltip')).toHaveCount(0);
				await expect(page.locator('#game-drawer')).toHaveScreenshot(`panel-${name}-${theme}.png`);
			};

			test('a scratch board', async({page}) => {
				await panel(page, 'scratch');
			});

			test('your own game as black, with komi, a scaling increment and extra time, your clock low', async({page}) => {
				// Game Start id white vs black yourColor size time inc incScales komi pieces caps unrated tournament trigger amount bot opening
				reply('Game Start 7 alice vs Guest1 black 6 900 2 1 3 28 1 0 1 20 300 0 1', 'Game#7 Timems 912340 9050');
				await expect(page.locator('#player-me-name')).toHaveText('Guest1');
				await panel(page, 'own-game');
			});

			test('your own game as white, no komi, a fixed increment', async({page}) => {
				reply('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0', 'Game#8 Time 600 600');
				await expect(page.locator('#player-me-name')).toHaveText('Guest1');
				await panel(page, 'own-white');
			});

			test('a game over, looking back at a move', async({page}) => {
			reply('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0', 'Game#8 Time 600 600');
			for(const ply of ['P A1', 'P E5', 'P B1', 'P E4', 'P C1']){reply(`Game#8 ${ply}`);}
			reply('Game#8 Over 0-R');
			await expect(page.locator('#gameoveralert.show')).toBeVisible();
			await page.evaluate(() => {hideDialog('gameoveralert'); previousMove(); previousMove();});
			await expect(page.locator('#gameoveralert')).not.toHaveAttribute('open');
			await expect(page.locator('#moveslist .move-list__move--current')).toHaveText('b1');
			await panel(page, 'game-over');
		});

		test('your undo request and their draw offer', async({page}) => {
			reply('Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0', 'Game#8 Time 600 600', 'Game#8 P A1');
			await expect(page.locator('#undo')).toHaveClass('game-panel__request');
			await page.evaluate(() => server.undo());
			reply('Game#8 OfferDraw');
			await expect(page.locator('#undo')).toHaveClass('game-panel__request game-panel__request--mine');
			await expect(page.locator('#draw')).toHaveClass('game-panel__request game-panel__request--theirs');
			await page.evaluate(() => boardProbe.whenIdle());
			// bob's clock runs: held where it was recorded
			await page.evaluate(() => {
				if(gameStore.stopClock){gameStore.stopClock();}
				else{stopTime();}
				gameStore.setClocks(600000, 599000);
			});
			await panel(page, 'requests');
		});

		test('watching a game', async({page}) => {
				// Observe id white black size time inc incScales komi pieces caps unrated tournament trigger amount opening
				reply('Observe 9 carol dave 7 1200 15 0 4 40 2 0 1 40 610 0', 'Game#9 Time 1200 1185');
				await expect(page.locator('#player-opp-name')).toHaveText('carol');
				await panel(page, 'watching');
			});
		});

		test.describe('settings drawer', () => {
			// tall enough that the whole drawer shows without scrolling inside it
			test.use({viewport: {width: 1280, height: 3200}});

			test.beforeEach(async({page}) => {
				// logged in as a player, so the Account tab is there
				await page.evaluate(() => {Object.assign(sessionStore, {status: 'in', name: 'bob'});});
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
				// off the button, so neither the help text around it nor its hover look is in the picture
				await page.mouse.move(1000, 1000);
				await expect(page.locator('.tooltip')).toHaveCount(0);
				// the menu's blurred shadow over the button draws a shade, and a pixel or two, apart from run to
				// run: 2 pixels of this 225 by 3200 picture
				await expect(page.locator('#settings-drawer')).toHaveScreenshot(`settings-piece-menu-${theme}.png`, {threshold: 0.05, maxDiffPixelRatio: 0.000003});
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

		for(const dialog of ['creategamemodal', 'help-modal', 'privacy-modal']){
			test(`dialog ${dialog}`, async({page}) => {
				await page.evaluate((id) => showDialog(id), dialog);
				await expect(page.locator(`#${dialog}.show`)).toBeVisible();
				await expect(page.locator(`#${dialog} .modal-content`)).toHaveScreenshot(`${dialog}-${theme}.png`);
			});
		}

		// a dialog's other tabs and states; `open` is what to click, `shown` what then appears
		for(const [name, dialog, open, shown] of [
			['creategame-scratch', 'creategamemodal', 'a[href="#play-scratch"]', '#play-scratch.show'],
			['creategame-load', 'creategamemodal', 'a[href="#load-game"]', '#load-game.show'],
			['creategame-advanced', 'creategamemodal', '#headingOne button', '#collapseOne.show'],
			['help-rules', 'help-modal', 'a[href="#help-rules"]', '#help-rules.show'],
			['help-controls', 'help-modal', 'a[href="#help-controls"]', '#help-controls.show']
		]){
			test(`dialog ${name}`, async({page}) => {
				await page.evaluate((id) => showDialog(id), dialog);
				await expect(page.locator(`#${dialog}.show`)).toBeVisible();
				await page.locator(open).click();
				await expect(page.locator(shown)).toBeVisible();
				// off the control, so neither its hover look nor a tooltip is in the picture
				await page.mouse.move(0, 0);
				await expect(page.locator('.tooltip')).toHaveCount(0);
				await expect(page.locator(`#${dialog} .modal-content`)).toHaveScreenshot(`${name}-${theme}.png`);
			});
		}

		test('dialog creategame with a preset', async({page}) => {
			await page.evaluate(() => showDialog('creategamemodal'));
			await expect(page.locator('#creategamemodal.show')).toBeVisible();
			await page.locator('#preset').selectOption('league');
			await page.mouse.move(0, 0);
			await expect(page.locator('.tooltip')).toHaveCount(0);
			await expect(page.locator('#creategamemodal .modal-content')).toHaveScreenshot(`creategame-preset-${theme}.png`);
		});

		test('dialog gameoveralert', async({page}) => {
			await page.evaluate(() => {
				// a game you won as black, against a person: so with a rematch
				gameStore.lastGame = {bot: 0};
				Object.assign(gameData, {result: '0-1', my_color: 'black', observing: false});
				handleGameOverState();
			});
			await expect(page.locator('#gameoveralert.show')).toBeVisible();
			await expect(page.locator('#gameoveralert .modal-content')).toHaveScreenshot(`gameoveralert-${theme}.png`);
		});
	});
}

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}
