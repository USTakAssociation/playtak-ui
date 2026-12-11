/**
 * The rules as the 3D practice board applies them to clicks: where a stone may
 * go, which stacks may be lifted and where their pieces may drop, walls, and
 * how a game ends. Positions are set up by loading PTN or TPS, as a player would.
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
	await page.waitForTimeout(300);
}
async function clickAt(page, src){
	const where = () => page.evaluate((s) => {
		const p = new Function('return ' + s)().position.clone().project(camera);
		const r = canvas.getBoundingClientRect();
		return {x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height};
	}, src);
	// the camera can still be settling after a load: click once the spot stops moving
	let point = await where();
	for(let last = null; !last || Math.hypot(point.x - last.x, point.y - last.y) > 0.5;){
		last = point;
		await page.waitForTimeout(100);
		point = await where();
	}
	await page.mouse.click(point.x, point.y);
	await page.waitForTimeout(350);
}
// "c3" -> the square's 3D object
const square = (name) => `board.board_objects.find((s) => s.file === ${name.charCodeAt(0) - 97} && s.rank === ${Number(name.slice(1)) - 1})`;
const clickSquare = (page, name) => clickAt(page, square(name));
// a stack's pieces bottom first, as the saved positions write them: P/p flat, W/w wall, C/c cap
const stackOn = (page, name) => page.evaluate((s) => board.get_stack(new Function('return ' + s)()).map((p) => {
	const l = p.iscapstone ? 'c' : p.isstanding ? 'w' : 'p';
	return p.iswhitepiece ? l.toUpperCase() : l;
}).join(''), square(name));
const plies = (page) => page.evaluate(() => gameData.move_count);
const lifted = (page) => page.evaluate(() => board.selectedStack?.length ?? 0);
const lastPly = (page) => page.evaluate(() => document.querySelector('.curmove')?.textContent || null);
const PTN = (size, moves) => `[Size "${size}"]\n\n${moves}`;

test('a stone cannot be placed on an occupied square', async({page}) => {
	await clickSquare(page, 'c3');
	await clickSquare(page, 'c3');
	expect(await plies(page)).toBe(1);
	expect(await stackOn(page, 'c3')).toBe('p');
});

test('no walls in the first two plies, walls after', async({page}) => {
	const reserveFlat = 'board.piece_objects.find((p) => !p.onsquare && !p.iscapstone && p.iswhitepiece)';
	// in the opening a second click on the lifted stone puts it back rather than standing it up
	await clickAt(page, reserveFlat);
	await clickAt(page, 'board.selected');
	expect(await page.evaluate(() => board.selected?.isstanding ?? false)).toBe(false);
	await clickSquare(page, 'c3');
	expect(await stackOn(page, 'c3')).toBe('p');

	await load(page, PTN(5, '1. a1 e5'));
	// the top of white's reserve, the stone the board itself hands out next
	await clickAt(page, 'board.getfromstack(false, true)');
	await clickAt(page, 'board.selected');
	expect(await page.evaluate(() => board.selected?.isstanding)).toBe(true);
	await clickSquare(page, 'c3');
	expect(await stackOn(page, 'c3')).toBe('W');
});

test('only the player to move lifts a stack, and only after the opening', async({page}) => {
	await clickSquare(page, 'a1');
	await clickSquare(page, 'a1');
	expect(await lifted(page)).toBe(0);

	// white to move: white owns e5, black owns a1
	await load(page, PTN(5, '1. a1 e5'));
	await clickSquare(page, 'a1');
	expect(await lifted(page)).toBe(0);
	await clickSquare(page, 'e5');
	expect(await lifted(page)).toBe(1);
});

for(const [what, blocker] of [['a capstone', 'Ce4'], ['a wall', 'Se4']]){
	test(`a flat cannot move onto ${what}`, async({page}) => {
		await load(page, PTN(5, `1. a1 e5 2. b1 ${blocker}`));
		await clickSquare(page, 'e5');
		await clickSquare(page, 'e4');
		expect(await plies(page)).toBe(4);
		expect(await lifted(page)).toBe(1);
	});
}

test('a capstone on its own flattens a wall', async({page}) => {
	await load(page, PTN(5, '1. a1 e5 2. Cd4 Se4'));
	await clickSquare(page, 'd4');
	await clickSquare(page, 'e4');
	expect(await plies(page)).toBe(5);
	expect(await stackOn(page, 'e4')).toBe('pC');
	expect(await lastPly(page)).toBe('d4>');
});

test('a stack moves one square at a time in a straight line', async({page}) => {
	await load(page, PTN(5, '1. a1 e5 2. b1 b2'));
	await clickSquare(page, 'e5');
	await clickSquare(page, 'c3');
	expect(await lifted(page)).toBe(1);
	await clickSquare(page, 'd5');
	expect(await plies(page)).toBe(5);
	expect(await stackOn(page, 'd5')).toBe('P');
});

test('a stack can leave pieces behind and drop the rest along its way', async({page}) => {
	// white builds a 3-high stack on c3, then spreads two of it north
	await load(page, PTN(5, '1. a1 e5 2. c3 a5 3. c2 b5 4. c2+ d5 5. c2 e4 6. c2+ d4'));
	expect(await stackOn(page, 'c3')).toBe('PPP');
	await clickSquare(page, 'c3');
	expect(await lifted(page)).toBe(3);
	await clickSquare(page, 'c3');
	await clickSquare(page, 'c4');
	await clickSquare(page, 'c5');
	expect(await plies(page)).toBe(13);
	expect([await stackOn(page, 'c3'), await stackOn(page, 'c4'), await stackOn(page, 'c5')]).toEqual(['P', 'P', 'P']);
	expect(await lastPly(page)).toBe('2c3+11');
});

test('a road ends the game on the practice board', async({page}) => {
	await load(page, PTN(5, '1. a5 e1 2. b1 b5 3. c1 c5 4. d1 d5'));
	await clickSquare(page, 'a1');
	await expect.poll(() => page.evaluate(() => gameData.result)).toBe('R-0');
	expect(await page.locator('#alert-text').textContent()).toBe('Game over! R-0');
	await clickSquare(page, 'e3');
	expect(await plies(page)).toBe(9);
});

test('filling the board ends the game on flats', async({page}) => {
	// white on the corners and the centre, black on the edges: no road either way
	await load(page, PTN(3, '1. b1 a1 2. c1 a2 3. a3 c2 4. c3 b3'));
	await clickSquare(page, 'b2');
	await expect.poll(() => page.evaluate(() => gameData.result)).toBe('F-0');
	expect(await page.locator('#alert-text').textContent()).toBe('All spaces covered. Game over! F-0');
});

test('running out of pieces ends the game on flats, whoever runs out', async({page}) => {
	// 3x3 has 10 stones each: white has 9 under black's a1, so its last on b1 leaves 1 flat to black's 3
	// move number 1 is too low for 9 white stones, so the loader works the ply out from the pieces
	await load(page, '2,x,2/x3/1111111112,x2 1 1');
	await clickSquare(page, 'b1');
	await expect.poll(() => page.evaluate(() => gameData.result)).toBe('0-F');
	expect(await page.locator('#alert-text').textContent()).toBe('All white pieces used. Game over! 0-F');
});

test('a game loaded from TPS carries on from that position, and undo stops there', async({page}) => {
	await load(page, 'x4,1/x5/x5/x5/2,x4 1 3');
	// move 3, white to play
	const start = 4;
	expect(await plies(page)).toBe(start);
	await clickSquare(page, 'c3');
	expect(await plies(page)).toBe(start + 1);
	expect((await stackOn(page, 'c3')).length).toBe(1);
	await page.evaluate(() => undoMove());
	await page.evaluate(() => undoMove());
	expect(await plies(page)).toBe(start);
	expect(await stackOn(page, 'c3')).toBe('');
	expect(await stackOn(page, 'e5')).toBe('P');
});

test('a PTN file stops loading at its first illegal move', async({page}) => {
	// black's d4 lands on white's stone
	await load(page, PTN(5, '1. a1 e5 2. d4 d4 3. c3'));
	expect(await plies(page)).toBe(3);
	expect(await stackOn(page, 'd4')).toBe('P');
	expect(await stackOn(page, 'c3')).toBe('');
	expect(await page.locator('#alert-text').textContent()).toContain('d4');
});

for(const [tps, ply, toMove] of [['x4,1/x5/x5/x5/2,x4 1 10', 18, 'white'], ['x4,1/x5/x5/x5/2,x4 2 10', 19, 'black'], ['1,2,x3/x5/x5/x5/x5 1 2', 2, 'white']]){
	test(`TPS "${tps}" starts at ply ${ply}, ${toMove} to move, past the opening`, async({page}) => {
		await load(page, tps);
		expect(await plies(page)).toBe(ply);
		expect(await page.locator('#alert-text').textContent()).toContain(`It is ${toMove}'s turn`);
		expect(await page.evaluate(() => [board.game.ply, board.game.canPlace('wall')])).toEqual([ply, true]);
	});
}

test('undo takes the last ply back and frees its square', async({page}) => {
	await clickSquare(page, 'c3');
	await clickSquare(page, 'd3');
	await page.evaluate(() => undoMove());
	expect(await plies(page)).toBe(1);
	expect(await stackOn(page, 'd3')).toBe('');
	await clickSquare(page, 'd3');
	expect(await stackOn(page, 'd3')).toBe('P');
});
