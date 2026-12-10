/**
 * The move list beside the board: its rows as a player reads them, which move is marked as the one
 * on the board, stepping through the game, undo, results, positions loaded from TPS, and the PTN
 * written from it.
 */

import {test, expect}from '@playwright/test';

let errors;

test.beforeEach(async({page}) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof board === 'object');
	await page.evaluate(() => hideElement('landing'));
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

async function load(page, text){
	await page.evaluate((t) => {
		document.getElementById('loadptntext').value = t;
		load();
	}, text);
	await page.evaluate(() => new Promise((done) => animation.whenComplete(done)));
}

// each row's cells, "*" after the move on the board
const rows = (page) => page.evaluate(() => [...document.querySelectorAll('#moveslist tr')].map((tr) => [...tr.cells].map((td) => td.textContent + (td.querySelector('.curmove') ? '*' : '')).join(' | ')));
const shown = (page) => page.evaluate(() => gameData.move_shown);
// the moves part of the PTN written for this game
const ptnMoves = (page) => page.evaluate(() => getNotation().split('\r\n\r\n')[1]);

// white's road along the first rank: black's stone placed first, then white's
const ROAD = '[Size "5"]\n\n1. e5 a1\n2. b1 e4\n3. c1 e3\n4. d1 e2\n5. e1';

test('a game loaded from PTN, a row per move', async({page}) => {
	await load(page, ROAD);
	expect(await rows(page)).toEqual(['1. | e5 | a1', '2. | b1 | e4', '3. | c1 | e3', '4. | d1 | e2', '5. | e1* | ']);
	expect(await shown(page)).toBe(9);
	expect(await ptnMoves(page)).toBe('1. e5 a1\r\n2. b1 e4\r\n3. c1 e3\r\n4. d1 e2\r\n5. e1\r\n');
});

test('stepping through the game, and clicking a move', async({page}) => {
	await load(page, '[Size "5"]\n\n1. e5 a1\n2. b1 e4\n3. c1');
	const steps = [];
	for(const step of ['fastrewind()', 'stepforward()', 'stepforward()', 'stepback()', 'fastforward()', 'stepforward()']){
		await page.evaluate(step);
		steps.push([step, await shown(page), (await rows(page)).join(' / ')]);
	}
	await page.locator('#moveslist a').nth(2).click();
	steps.push(['click the third', await shown(page), (await rows(page)).join(' / ')]);
	expect(steps).toEqual([
		['fastrewind()', 0, '1. | e5 | a1 / 2. | b1 | e4 / 3. | c1 | '],
		['stepforward()', 1, '1. | e5* | a1 / 2. | b1 | e4 / 3. | c1 | '],
		['stepforward()', 2, '1. | e5 | a1* / 2. | b1 | e4 / 3. | c1 | '],
		['stepback()', 1, '1. | e5* | a1 / 2. | b1 | e4 / 3. | c1 | '],
		['fastforward()', 5, '1. | e5 | a1 / 2. | b1 | e4 / 3. | c1* | '],
		['stepforward()', 5, '1. | e5 | a1 / 2. | b1 | e4 / 3. | c1* | '],
		['click the third', 3, '1. | e5 | a1 / 2. | b1* | e4 / 3. | c1 | ']
	]);
});

test('undo takes moves off the list', async({page}) => {
	await load(page, ROAD);
	const steps = [];
	for(let i = 0; i < 3; i++){
		await page.evaluate(() => undoButton());
		await page.evaluate(() => new Promise((done) => animation.whenComplete(done)));
		steps.push([await shown(page), (await rows(page)).join(' / '), await ptnMoves(page)]);
	}
	expect(steps).toEqual([
		[8, '1. | e5 | a1 / 2. | b1 | e4 / 3. | c1 | e3 / 4. | d1 | e2*', '1. e5 a1\r\n2. b1 e4\r\n3. c1 e3\r\n4. d1 e2\r\n'],
		[7, '1. | e5 | a1 / 2. | b1 | e4 / 3. | c1 | e3 / 4. | d1* | ', '1. e5 a1\r\n2. b1 e4\r\n3. c1 e3\r\n4. d1\r\n'],
		[6, '1. | e5 | a1 / 2. | b1 | e4 / 3. | c1 | e3*', '1. e5 a1\r\n2. b1 e4\r\n3. c1 e3\r\n']
	]);
});

test('undo while looking back keeps that move on the board', async({page}) => {
	await load(page, '[Size "5"]\n\n1. e5 a1\n2. b1 e4\n3. c1');
	await page.evaluate(() => {stepback(); stepback();});
	await page.evaluate(() => undoButton());
	expect(await shown(page)).toBe(3);
	expect(await rows(page)).toEqual(['1. | e5 | a1', '2. | b1* | e4']);
});

// the position goes where the ply before it would: "load", marked as the one on the board
for(const [tps, label, ply, row] of [
	['x5/x5/x5/x5/1,2,x3 1 2', 'white to move', 2, '1. | -- | load*'],
	['x5/x5/x5/x5/1,2,1,x2 2 2', 'black to move', 5, '3. | load* | ']
]){
	test(`a position loaded from TPS, ${label}`, async({page}) => {
		await load(page, tps);
		expect(await shown(page)).toBe(ply);
		expect(await rows(page)).toEqual([row]);
		expect(await ptnMoves(page)).toBe(row.replace(/ \| /g, ' ').replace('*', '').trim() + '\r\n');
	});
}
