/**
 * The Vue app runs beside the old page: a ?load= link still opens its game, and
 * an unknown path lands on the home page with the link's query kept.
 */

import {test, expect}from '@playwright/test';

const TPS = 'x4,1/x5/x5/x5/2,x4 1 3';

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
});

for(const path of ['/', '/no/such/page']){
	test(`a ?load= link at ${path} opens its position`, async({page}) => {
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.goto(`${path}?load=${encodeURIComponent(TPS)}`);
		await page.waitForFunction(() => typeof board === 'object' && gameData.move_count === 4);
		expect(new URL(page.url()).pathname).toBe('/');
		expect(new URL(page.url()).searchParams.get('load')).toBe(TPS);
		// the TPS's white flat on e5, so the position really came from the link
		expect(await page.evaluate(() => board.get_stack(board.get_board_obj(4, 4)).length)).toBe(1);
		await expect(page.locator('#app')).toBeAttached();
		expect(errors).toEqual([]);
	});
}
