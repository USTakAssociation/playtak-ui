/**
 * The ratings page (/ratings) against a fake GET /v1/ratings: pages, ranks and bots, a player's link
 * opening their page (old ratings.html links too), one who isn't listed, the search, rows per page, and the URL.
 */

import {test, expect}from '@playwright/test';

// 250 players, highest first; player5 is a bot, so it has no rank and the ones after it move up
const players = Array.from({length: 250}, (_, i) => ({
	name: i === 5 ? 'Bot5' : `player${i}`, rating: 2000.7 - i, ratedgames: 10 + i, maxrating: 2100,
	participation_rating: 1990 - i, isbot: i === 5, rank: i === 5 ? null : i < 5 ? i + 1 : i
}));

let asked;

test.beforeEach(async({page}) => {
	asked = [];
	page.on('pageerror', (e) => {throw e;});
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	// the API's paging, q (a %…% pattern ignoring case), around (exact name), sort and order
	await page.route(/^http:\/\/localhost:9998\/v1\/ratings\?/, (r) => {
		const q = new URL(r.request().url()).searchParams;
		asked.push(Object.fromEntries(q));
		const limit = Number(q.get('limit'));
		const text = (q.get('q') ?? '').replace(/%/g, '').toLowerCase();
		const list = players.filter((p) => p.name.toLowerCase().includes(text));
		// sort and order, the list's own order (participation_rating, highest first) by default
		const sort = q.get('sort');
		if(sort){
			list.sort((a, b) => sort === 'name' ? a.name.toLowerCase().localeCompare(b.name.toLowerCase()) : a[sort] - b[sort]);
			if(q.get('order') !== 'asc'){list.reverse();}
		}
		let pageNum = Number(q.get('page'));
		if(q.has('around')){
			const at = list.findIndex((p) => p.name === q.get('around'));
			if(at < 0){return r.fulfill({status: 404, json: {error: 'not_found'}});}
			pageNum = Math.floor(at / limit);
		}
		r.fulfill({json: {items: list.slice(pageNum * limit, (pageNum + 1) * limit), total: list.length, page: pageNum + 1, perPage: limit,
			totalPages: Math.ceil(list.length / limit)}});
	});
});

const rows = (page) => page.locator('.ratings tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((td) => td.querySelector('img')?.alt ?? td.textContent.trim())));
const picked = (page) => page.locator('.ratings__row--picked td:nth-child(2)').allTextContents();

test('a page of players: ranks, bots unranked, names linking to their games, and the app\'s header over it', async({page}) => {
	await page.goto('/ratings');
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
	expect((await rows(page)).slice(4, 7)).toEqual([['5.', 'player4', '1986', '1996', '14'], ['Bot', 'Bot5', '1985', '1995', '15'], ['6.', 'player6', '1984', '1994', '16']]);
	expect(await page.locator('.ratings tbody tr').count()).toBe(100);
	await expect(page.getByRole('link', {name: 'player4', exact: true})).toHaveAttribute('href', /games\/search\?player_white=player4&/);
	// the table scrolls under its header, with the pager below it in view
	await expect(page.locator('.ratings__pager')).toBeInViewport();
	const scroll = page.locator('.ratings__scroll');
	await scroll.evaluate((el) => {el.scrollTop = 1000;});
	expect(await scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
	await expect(page.locator('.ratings th').first()).toBeInViewport();
	await expect(page.getByRole('button', {name: 'Previous page'})).toBeDisabled();
	await page.getByRole('button', {name: 'Next page'}).click();
	await expect(page.locator('.ratings__range')).toHaveText('101–200 of 250');
	await expect(page).toHaveURL(/\/ratings\?page=2$/);
	expect(asked.at(-1)).toEqual({limit: '100', page: '1'});
	expect((await rows(page))[0][1]).toBe('player100');
	// a new page starts at its top
	expect(await scroll.evaluate((el) => el.scrollTop)).toBe(0);
	await page.getByRole('button', {name: 'Last page'}).click();
	await expect(page.locator('.ratings__range')).toHaveText('201–250 of 250');
	await expect(page.getByRole('button', {name: 'Next page'})).toBeDisabled();
	await page.getByRole('button', {name: 'First page'}).click();
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
	// the page covers the board, under the app's header
	await expect(page.locator('#header')).toBeVisible();
});

test('an old ratings.html#name link opens that player\'s page with their row picked out', async({page}) => {
	await page.goto('/ratings.html#player150');
	await expect(page).toHaveURL(/\/ratings#player150$/);
	await expect(page.locator('.ratings__range')).toHaveText('101–200 of 250');
	expect(asked).toEqual([{limit: '100', page: '0', around: 'player150'}]);
	expect(await picked(page)).toEqual(['player150']);
	await expect(page.locator('.ratings__row--picked')).toBeInViewport();
	// a rank links to its player, on the page already shown
	await page.locator('tr', {hasText: 'player120'}).getByRole('button').click();
	await expect(page).toHaveURL(/#player120$/);
	expect(await picked(page)).toEqual(['player120']);
	expect(asked.length).toBe(1);
});

test('a player who isn\'t listed is said so, over the first page', async({page}) => {
	await page.goto('/ratings#nobody');
	await expect(page.locator('.ratings__notice')).toHaveText('nobody isn\'t on the ratings list.');
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
});

test('the search matches part of a name, ignoring case', async({page}) => {
	await page.goto('/ratings');
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
	const box = page.getByRole('searchbox', {name: 'Find a player'});
	// typing alone doesn't search
	await box.fill('PLAYER24');
	expect(asked.length).toBe(1);
	await page.getByRole('button', {name: 'Search'}).click();
	await expect.poll(async() => (await rows(page)).map((r) => r[1])).toEqual(['player24', ...Array.from({length: 10}, (_, i) => `player${240 + i}`)]);
	expect(asked.at(-1)).toEqual({limit: '100', page: '0', q: '%PLAYER24%'});
	await expect(page).toHaveURL(/\/ratings\?q=PLAYER24$/);
	// one page
	await expect(page.locator('.ratings__range')).toHaveText('1–11 of 11');
	await expect(page.getByRole('button', {name: 'Next page'})).toBeDisabled();
	// Enter searches too
	await box.fill('zzz');
	await box.press('Enter');
	await expect(page.locator('.ratings__notice')).toHaveText('No players match “zzz”.');
});

test('rows per page: a new size keeps the first row shown, and the URL shares the view', async({page}) => {
	await page.goto('/ratings');
	await page.getByRole('button', {name: 'Next page'}).click();
	await expect(page.locator('.ratings__range')).toHaveText('101–200 of 250');
	await page.getByLabel('Rows per page').selectOption('25');
	await expect(page.locator('.ratings__range')).toHaveText('101–125 of 250');
	await expect(page).toHaveURL(/\/ratings\?page=5&perPage=25$/);
	expect(asked.at(-1)).toEqual({limit: '25', page: '4'});
	expect(await page.locator('.ratings tbody tr').count()).toBe(25);
	// a rank's link keeps the size; back returns to the page
	await page.locator('tr', {hasText: 'player110'}).getByRole('button').click();
	await expect(page).toHaveURL(/\/ratings\?perPage=25#player110$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/ratings\?page=5&perPage=25$/);
	// a shared link opens its view
	await page.goto('/ratings?q=player2&page=2&perPage=25');
	await expect(page.locator('.ratings__range')).toHaveText('26–50 of 61');
	await expect(page.getByRole('searchbox', {name: 'Find a player'})).toHaveValue('player2');
	expect(asked.at(-1)).toEqual({limit: '25', page: '1', q: '%player2%'});
	await page.goto('/ratings?perPage=25#player150');
	await expect(page.locator('.ratings__range')).toHaveText('151–175 of 250');
	expect(asked.at(-1)).toEqual({limit: '25', page: '0', around: 'player150'});
});

test('Log In in the header leaves the ratings for the landing page, Events for the events page', async({page}) => {
	await page.goto('/ratings');
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
	await expect(page.locator('#landing')).toHaveCount(0);
	await page.locator('#login-button').click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('#landing')).toBeVisible();
	await page.goto('/ratings');
	await page.setViewportSize({width: 1400, height: 800});
	await page.locator('#events-button').click();
	await expect(page).toHaveURL(/\/events$/);
	await expect(page.locator('#events')).toBeVisible();
});

test('logged out, the header\'s menu has the ratings', async({page}) => {
	await page.setViewportSize({width: 1400, height: 800});
	await page.goto('/');
	await page.evaluate(() => {sessionStore.landing = false; window.samePage = true;});
	await page.locator('#ratings-link a').click();
	await expect(page).toHaveURL(/\/ratings$/);
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
	// in the same page, no reload, and back is the board again
	await page.goBack();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('.ratings')).toHaveCount(0);
	expect(await page.evaluate(() => window.samePage)).toBe(true);
});

test('a column clicked sorts by it, again turns it round, and the ranks stay', async({page}) => {
	await page.goto('/ratings');
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
	await expect(page.locator('th[aria-sort]')).toHaveText('Rating');
	const head = (name) => page.locator('th').getByRole('button', {name, exact: true});
	await head('Games').click();
	await expect(page).toHaveURL(/\/ratings\?sort=ratedgames$/);
	await expect.poll(async() => (await rows(page))[0]).toEqual(['249.', 'player249', '1741', '1751', '259']);
	expect(asked.at(-1)).toEqual({limit: '100', page: '0', sort: 'ratedgames', order: 'desc'});
	await expect(page.locator('th[aria-sort="descending"]')).toHaveText('Games');
	await head('Games').click();
	await expect(page).toHaveURL(/\/ratings\?sort=ratedgames&order=asc$/);
	await expect.poll(async() => (await rows(page))[0][1]).toBe('player0');
	await expect(page.locator('th[aria-sort="ascending"]')).toHaveText('Games');
	// names A to Z first, ignoring case
	await head('Player').click();
	await expect(page).toHaveURL(/\/ratings\?sort=name$/);
	await expect.poll(async() => (await rows(page))[0][1]).toBe('Bot5');
	expect(asked.at(-1)).toEqual({limit: '100', page: '0', sort: 'name', order: 'asc'});
	// back to the list's own order: nothing in the URL
	await head('Rating').click();
	await expect(page).toHaveURL(/\/ratings$/);
	await expect.poll(async() => (await rows(page))[0][1]).toBe('player0');
	// a player's link finds them in the order shown, and a new order keeps them picked
	await page.goto('/ratings?sort=name#player150');
	await expect.poll(() => asked.at(-1)).toEqual({limit: '100', page: '0', around: 'player150', sort: 'name', order: 'asc'});
	await head('Games').click();
	await expect(page).toHaveURL(/\/ratings\?sort=ratedgames#player150$/);
	await expect.poll(() => asked.at(-1)).toEqual({limit: '100', page: '0', around: 'player150', sort: 'ratedgames', order: 'desc'});
	await expect.poll(() => picked(page)).toEqual(['player150']);
});

test('the header leads back to the board, and to a game in progress', async({page}) => {
	await page.setViewportSize({width: 1400, height: 800});
	await page.goto('/');
	await page.evaluate(() => {sessionStore.landing = false;});
	// at the board itself, nothing to go back to
	await expect(page.locator('#board-link')).toHaveCount(0);
	await page.locator('#ratings-link a').click();
	await expect(page.locator('#board-link')).toHaveText('Board');
	// a game played (or watched) is one to get back to
	await page.evaluate(() => {gameStore.data.is_scratch = false;});
	await expect(page.locator('#board-link')).toHaveText('Back to game');
	await page.locator('#board-link').click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('.ratings')).toHaveCount(0);
	await expect(page.locator('#board-link')).toHaveCount(0);
});

test('New Game from the ratings opens on the board, not over the landing page', async({page}) => {
	await page.setViewportSize({width: 1400, height: 800});
	await page.goto('/ratings');
	await expect(page.locator('.ratings__range')).toHaveText('1–100 of 250');
	await page.locator('#main-nav button', {hasText: 'New Game'}).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('#creategamemodal')).toBeVisible();
	await expect(page.locator('#landing')).toBeHidden();
});
