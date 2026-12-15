/**
 * Real games, watched on the 3D board: after every ply the board must hold the
 * position the client of record held (tests/fixtures/real-games.json.gz, from
 * record-games.ts). A sample of every size and both openings, so the board's
 * rules can change hands without a game coming out differently.
 */

import {test, expect}from '@playwright/test';
import {readFileSync}from 'node:fs';
import {gunzipSync}from 'node:zlib';

const games = JSON.parse(gunzipSync(readFileSync(new URL('../fixtures/real-games.json.gz', import.meta.url))));
// the first few of each size and opening, plus the road and flat wins among the rest
const sample = [];
for(const size of [3, 4, 5, 6, 7, 8]){
	for(const opening of ['swap', 'double black stack']){
		sample.push(...games.filter((g) => g.size === size && g.opening === opening).slice(0, 3));
	}
}
sample.push(...games.filter((g) => /R|F/.test(g.result) && !sample.includes(g)).slice(0, 12));

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
});

test(`${sample.length} real games come out the same on the 3D board`, async({page}) => {
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
	// the board keeps a move the rules refuse, so a disagreement only shows in the console
	page.on('console', (m) => m.text().startsWith('The rules disagree') && errors.push(m.text()));
	for(const g of sample){
		const positions = await page.evaluate(async({g, opening}) => {
			// Observe id white black size time inc incScales komi pieces caps unrated tournament trigger amount opening
			await server.msg(`Observe ${g.id} white black ${g.size} 600 0 0 ${g.komi} ${g.pieces} ${g.capstones} 0 0 0 0 ${opening}`);
			for(const m of g.moves){await server.msg(`Game#${g.id} ${m}`);}
			return boardProbe.positions().map((pos) => pos.map((sq) => sq.join('')));
		}, {g, opening: g.opening === 'double black stack' ? 1 : 0});
		expect(positions, `game ${g.id}`).toEqual(g.positions);
	}
	expect(errors).toEqual([]);
});
