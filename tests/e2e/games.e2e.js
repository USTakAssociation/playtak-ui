/**
 * The games history (/games) against a fake GET /v1/games-history: the list and its pager, the search dialog
 * and its date range, the URL, a player's name finding their games, the columns, the PTN (shown, copied,
 * downloaded, reviewed), the database info, and the old games site's links.
 */

import {test, expect}from '@playwright/test';

// 120 games, newest (id 120) first: alice and bob take turns as white, every third is 6x6, a day apart in 2024
const games = Array.from({length: 120}, (_, i) => {
	const id = 120 - i;
	return {
		id, date: Date.UTC(2024, 0, 1, 12) + (id - 1) * 86400000, size: id % 3 ? 5 : 6,
		player_white: id % 2 ? 'alice' : 'bob', player_black: id % 2 ? 'bob' : 'alice',
		notation: 'P A1,P E5,M A1 A2 1', result: id % 2 ? 'R-0' : '0-F', timertime: 600, timerinc: 20,
		rating_white: 1600, rating_black: 1500, rating_change_white: 50, rating_change_black: -50,
		unrated: 0, tournament: 0, increment_scales: 0, komi: 0, pieces: -1, capstones: -1,
		extra_time_amount: 0, extra_time_trigger: 0, opening: 'swap'
	};
});

let asked;

test.beforeEach(async({page, context}) => {
	asked = [];
	page.on('pageerror', (e) => {throw e;});
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.route(/^http:\/\/localhost:9998\/v1\/games-history/, (r) => {
		const url = new URL(r.request().url());
		const rest = url.pathname.replace('/v1/games-history', '');
		if(rest === '/db'){return r.fulfill({json: {size: 375959552, mtime: '2026-12-13T07:35:00.336Z', mtimeMs: Date.UTC(2026, 11, 13, 7, 35)}});}
		if(rest){
			const game = games.find((g) => g.id === Number(rest.slice(1)));
			return game ? r.fulfill({json: game}) : r.fulfill({status: 404, json: {error: 'not_found'}});
		}
		const q = url.searchParams;
		asked.push(Object.fromEntries(q));
		// the filters the tests use: a player (either side with mirror), size, komi, and a ms range
		const mirror = q.get('mirror') === 'true';
		let list = games.filter((g) => {
			const white = q.get('player_white'), black = q.get('player_black');
			const plays = (side, name) => !name || g[`player_${side}`] === name || (mirror && g[`player_${side === 'white' ? 'black' : 'white'}`] === name);
			const [from, to] = (q.get('date') ?? '').split('-').map(Number);
			return plays('white', white) && plays('black', black) && (!q.get('size') || g.size === Number(q.get('size'))) && (!q.get('komi') || g.komi === Number(q.get('komi')))
				&& (!q.get('date') || (g.date >= from && g.date <= to));
		});
		const limit = Number(q.get('limit')), pageNum = Number(q.get('page'));
		r.fulfill({json: {items: list.slice(pageNum * limit, (pageNum + 1) * limit), total: list.length, page: pageNum + 1, perPage: limit,
			totalPages: Math.ceil(list.length / limit)}});
	});
	await page.setViewportSize({width: 1400, height: 800});
});

const ids = (page) => page.locator('.games tbody tr').evaluateAll((trs) => trs.map((tr) => Number(tr.dataset.id)));
const heads = (page) => page.locator('.games thead th').allTextContents();

test('a page of games, newest first, each row as the old site showed it, and the pager', async({page}) => {
	await page.goto('/games');
	await expect(page.locator('.pager__range')).toHaveText('1–50 of 120');
	expect(asked[0]).toEqual({mirror: 'true', limit: '50', page: '0'});
	expect(await heads(page)).toEqual(['ID', 'Size', 'Rules', 'Clock', 'White', 'Black', 'Result', 'Time UTC', 'Type', 'Notation', 'Review']);
	const cells = await page.locator('.games tbody tr').first().locator('td').allTextContents();
	expect(cells.slice(0, 9).map((c) => c.trim())).toEqual(['120', '6x6', '', '10 + 20', 'bob1600 +5.0', 'alice1500 -5.0', '0-F', '2024-04-29 12:00:00', 'Normal']);
	await page.getByRole('button', {name: 'Next page'}).click();
	await expect(page.locator('.pager__range')).toHaveText('51–100 of 120');
	await expect(page).toHaveURL(/\/games\?page=2$/);
	expect((await ids(page))[0]).toBe(70);
	await page.getByLabel('Rows per page').selectOption('25');
	await expect(page).toHaveURL(/\/games\?page=3&perPage=25$/);
	await expect(page.locator('.pager__range')).toHaveText('51–75 of 120');
});

test('the search dialog: its fields go to the URL and the API, the dates as a ms range, and it opens on the search shown', async({page}) => {
	await page.goto('/games');
	await expect(page.locator('.pager__range')).toHaveText('1–50 of 120');
	await page.getByRole('button', {name: 'Search', exact: true}).click();
	const dialog = page.locator('#games-search');
	await expect(dialog).toBeVisible();
	// a bad ID is said so, and can't be searched
	await dialog.locator('#games-search-id').fill('5-');
	await expect(dialog.locator('button[type="submit"]')).toBeDisabled();
	await dialog.locator('#games-search-id').fill('');
	await dialog.locator('#games-search-white').fill(' alice ');
	await dialog.locator('#games-search-size').selectOption('6');
	// komi 0 is a filter too, not "any"
	await dialog.locator('#games-search-komi').selectOption('0');
	await dialog.locator('#games-search-dates-from').fill('2024-02-01');
	await dialog.locator('#games-search-dates-to').fill('2024-02-29');
	await dialog.locator('#games-search-mirror').uncheck();
	await dialog.locator('button[type="submit"]').click();
	await expect(dialog).toBeHidden();
	await expect(page).toHaveURL(/\/games\?player_white=alice&size=6&komi=0&from=2024-02-01&to=2024-02-29&mirror=false$/);
	await expect.poll(() => asked.at(-1)).toEqual({player_white: 'alice', size: '6', komi: '0', date: `${Date.UTC(2024, 1, 1)}-${Date.UTC(2024, 2, 1) - 1}`, limit: '50', page: '0'});
	// 6x6 games with alice as white in February: ids 33, 39, 45, 51, 57
	await expect.poll(() => ids(page)).toEqual([57, 51, 45, 39, 33]);
	await page.getByRole('button', {name: 'Search', exact: true}).click();
	await expect(dialog.locator('#games-search-white')).toHaveValue('alice');
	await expect(dialog.locator('#games-search-dates-to')).toHaveValue('2024-02-29');
	await expect(dialog.locator('#games-search-komi')).toHaveValue('0');
	await expect(dialog.locator('#games-search-mirror')).not.toBeChecked();
	await dialog.getByRole('button', {name: 'Cancel'}).click();
	await page.getByRole('button', {name: 'Clear search'}).click();
	await expect(page).toHaveURL(/\/games$/);
	await expect(page.locator('.pager__range')).toHaveText('1–50 of 120');
});

test('the date range is picked on a calendar: a click for the start, one for the end', async({page}) => {
	await page.goto('/games?from=2024-03-10');
	await page.getByRole('button', {name: 'Search', exact: true}).click();
	await page.getByRole('button', {name: 'Pick the dates on a calendar'}).click();
	// it opens on the start's month, picking the end
	await expect(page.locator('.date-range__month')).toContainText('March 2024');
	await expect(page.locator('.date-range__hint')).toHaveText('Pick the end');
	await page.getByRole('button', {name: 'March 20, 2024'}).click();
	await expect(page.locator('.date-range__calendar')).toHaveCount(0);
	await expect(page.locator('#games-search-dates-to')).toHaveValue('2024-03-20');
	// a start again: before the old start, and the end is cleared to be picked
	await page.getByRole('button', {name: 'Pick the dates on a calendar'}).click();
	await page.getByRole('button', {name: 'Previous month'}).click();
	await page.getByRole('button', {name: 'February 5, 2024'}).click();
	await expect(page.locator('#games-search-dates-from')).toHaveValue('2024-02-05');
	await expect(page.locator('#games-search-dates-to')).toHaveValue('');
	await page.getByRole('button', {name: 'February 7, 2024'}).click();
	await expect(page.locator('#games-search-dates-to')).toHaveValue('2024-02-07');
	// typed, a day that isn't one is said so and not taken
	await page.locator('#games-search-dates-to').fill('2024-02-31');
	await expect(page.locator('.date-range__help')).toHaveClass(/date-range__help--bad/);
	await page.locator('#games-search button[type="submit"]').click();
	await expect(page).toHaveURL(/\/games\?from=2024-02-05&to=2024-02-07$/);
});

test('a player\'s name finds their games, either color, and an old site\'s search link opens the same', async({page}) => {
	await page.goto('/games');
	await expect(page.locator('.pager__range')).toHaveText('1–50 of 120');
	await page.locator('.games tbody tr').first().getByRole('link', {name: 'alice'}).click();
	await expect(page).toHaveURL(/\/games\?player_black=alice$/);
	await expect.poll(() => asked.at(-1)).toEqual({player_black: 'alice', mirror: 'true', limit: '50', page: '0'});
	await page.goto('/games/search?player_white=bob&mirror=true');
	await expect(page).toHaveURL(/\/games\?player_white=bob&mirror=true$/);
	await expect(page.locator('.pager__range')).toHaveText('1–50 of 120');
});

test('columns are shown or hidden from the menu, which stays open, and kept for the next visit', async({page}) => {
	await page.goto('/games');
	await page.getByRole('button', {name: 'Columns'}).click();
	await page.getByRole('checkbox', {name: 'Rules'}).uncheck();
	await page.getByRole('checkbox', {name: 'Review'}).uncheck();
	await expect(page.locator('#games-columns-menu')).toBeVisible();
	expect(await heads(page)).toEqual(['ID', 'Size', 'Clock', 'White', 'Black', 'Result', 'Time UTC', 'Type', 'Notation']);
	await page.reload();
	await expect(page.locator('.pager__range')).toHaveText('1–50 of 120');
	expect(await heads(page)).toEqual(['ID', 'Size', 'Clock', 'White', 'Black', 'Result', 'Time UTC', 'Type', 'Notation']);
	expect(await page.locator('.games tbody tr').first().locator('td').count()).toBe(9);
});

test('a game\'s PTN: shown, copied with an alert, downloaded, and linked to review', async({page}) => {
	await page.goto('/games');
	const row = page.locator('.games tbody tr').first();
	await row.getByRole('button', {name: 'Copy the PTN'}).click();
	await expect(page.locator('#alert-text')).toHaveText('Copied game 120\'s PTN to the clipboard');
	const copied = await page.evaluate(() => navigator.clipboard.readText());
	expect(copied).toContain('[Player1 "bob"]');
	expect(copied).toContain('\n1. a1 e5\n2. a1+\n0-F\n');
	const download = page.waitForEvent('download');
	await row.getByRole('button', {name: 'Download the PTN'}).click();
	expect((await download).suggestedFilename()).toBe('bob vs alice 2024.04.29 12.00.ptn');
	await expect(row.getByRole('link', {name: 'Play Tak'})).toHaveAttribute('href', '/?load=' + encodeURIComponent(copied));
	await expect(row.getByRole('link', {name: 'PTN Ninja'})).toHaveAttribute('href', 'https://ptn.ninja/' + encodeURIComponent(copied));
	await row.getByRole('button', {name: 'Show the PTN'}).click();
	await expect(page.locator('#games-ptn')).toBeVisible();
	await expect(page.locator('#games-ptn .modal-title')).toHaveText('PTN · game 120');
	expect(await page.locator('.games-ptn__text').textContent()).toBe(copied);
});

test('Play Tak opens the game on the board in this tab, as the server allows one connection', async({page, context}) => {
	const players = () => page.evaluate(() => [gameStore.names.white, gameStore.names.black]);
	await page.goto('/games?player_white=bob&page=2');
	await expect.poll(() => ids(page)).toContain(70);
	const scrolled = () => page.locator('.games__scroll').evaluate((el) => el.scrollTop);
	// game 50, well down the list: bob white
	const row = page.locator('.games tbody tr').nth(20);
	await row.scrollIntoViewIfNeeded();
	const top = await scrolled();
	expect(top).toBeGreaterThan(0);
	await row.getByRole('link', {name: 'Play Tak'}).click();
	await expect(page).toHaveURL(/\/\?load=/);
	await expect.poll(players).toEqual(['bob', 'alice']);
	// the header's link goes back to the search and page left, scrolled where it was; then another game from its PTN
	await page.locator('#main-nav a[href^="/games"]').click();
	await expect(page).toHaveURL(/\/games\?player_white=bob&page=2$/);
	await expect.poll(async() => (await ids(page))[0]).toBe(70);
	await expect.poll(scrolled).toBe(top);
	// the game reviewed is marked, and only it
	await expect(page.locator('.games__row--last')).toHaveAttribute('data-id', '50');
	await expect(page.locator('.games__row--last')).toHaveCount(1);
	await page.locator('.games tbody tr').nth(1).getByRole('button', {name: 'Show the PTN'}).click();
	await page.locator('#games-ptn').getByRole('link', {name: 'Review on Play Tak'}).click();
	await expect.poll(players).toEqual(['alice', 'bob']);
	await expect(page.locator('#games-ptn')).toBeHidden();
	// the old site's address for it
	await page.goto('/games/120/playtakviewer');
	await expect(page).toHaveURL(/\/\?load=/);
	await expect.poll(players).toEqual(['bob', 'alice']);
	expect(context.pages()).toHaveLength(1);
});

test('an old link to a game shows its PTN over the list', async({page}) => {
	for(const path of ['/games/7/view', '/games/7']){
		await page.goto(path);
		await expect(page.locator('#games-ptn .modal-title')).toHaveText('PTN · game 7');
		await expect(page.locator('.pager__range')).toHaveText('1–50 of 120');
	}
});

test('the info: the database to download, its size and age, and how the search reads', async({page}) => {
	await page.goto('/games');
	await page.getByRole('button', {name: 'Info'}).click();
	await expect(page.locator('#games-database-info')).toHaveText(' (about 376 MB, updated 2026-12-13 07:35:00 UTC)');
	await expect(page.locator('#games-database-link')).toHaveAttribute('href', '/games_anon.db.gz');
	await expect(page.locator('#games-info')).toContainText('Mirror also matches the players and the result');
});
