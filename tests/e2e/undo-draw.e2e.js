/**
 * The undo and draw buttons in a game against someone: what a click sends, what the opponent's
 * requests do, and how each button shows where things stand.
 */

import {test, expect}from '@playwright/test';

let socket;
let sent;

test.beforeEach(async({page}) => {
	sent = [];
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => {
			const line = String(m).trim();
			if(line.startsWith('Login Guest')){reply('Welcome Guest1!');}
			else if(line !== 'PING' && !line.startsWith('Client') && !line.startsWith('Protocol')){sent.push(line);}
		});
	});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => sessionStore.landing = false);
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	sent.length = 0;
});

// what the buttons show, and what was sent since last asked
async function state(page){
	await page.waitForTimeout(100);
	const classes = await page.evaluate(() => [document.getElementById('undo').getAttribute('class'), document.getElementById('draw').getAttribute('class')]);
	return [...classes, sent.splice(0).join(', ')];
}

async function steps(page, list){
	const out = [];
	for(const step of list){
		if(!step.endsWith(')')){reply(step);}
		else{await page.evaluate(step);}
		out.push([step, ...await state(page)]);
	}
	return out;
}

const START = 'Game Start 8 Guest1 vs bob white 5 600 20 0 0 21 1 0 0 0 0 0 0';

test('your own undo and draw requests', async({page}) => {
	reply(START);
	expect(await steps(page, ['server.undo()', 'server.draw()', 'Game#8 P A1', 'server.undo()', 'server.undo()', 'server.draw()', 'server.draw()'])).toEqual([
		// nothing to undo before the first move
		['server.undo()', null, 'game-panel__request', ''],
		['server.draw()', null, 'game-panel__request game-panel__request--mine', 'Game#8 OfferDraw'],
		['Game#8 P A1', 'game-panel__request', 'game-panel__request game-panel__request--mine', ''],
		['server.undo()', 'game-panel__request game-panel__request--mine', 'game-panel__request game-panel__request--mine', 'Game#8 RequestUndo'],
		['server.undo()', 'game-panel__request', 'game-panel__request game-panel__request--mine', 'Game#8 RemoveUndo'],
		['server.draw()', 'game-panel__request', 'game-panel__request', 'Game#8 RemoveDraw'],
		['server.draw()', 'game-panel__request', 'game-panel__request game-panel__request--mine', 'Game#8 OfferDraw']
	]);
});

test('the opponent\'s requests, accepted', async({page}) => {
	reply(START, 'Game#8 P A1');
	expect(await steps(page, ['Game#8 RequestUndo', 'Game#8 RemoveUndo', 'Game#8 RequestUndo', 'server.undo()', 'Game#8 Undo', 'Game#8 OfferDraw', 'Game#8 RemoveDraw', 'Game#8 OfferDraw', 'server.draw()'])).toEqual([
		['Game#8 RequestUndo', 'game-panel__request game-panel__request--theirs', 'game-panel__request', ''],
		['Game#8 RemoveUndo', 'game-panel__request', 'game-panel__request', ''],
		['Game#8 RequestUndo', 'game-panel__request game-panel__request--theirs', 'game-panel__request', ''],
		['server.undo()', 'game-panel__request', 'game-panel__request', 'Game#8 RequestUndo'],
		['Game#8 Undo', 'game-panel__request', 'game-panel__request', ''],
		['Game#8 OfferDraw', 'game-panel__request', 'game-panel__request game-panel__request--theirs', ''],
		['Game#8 RemoveDraw', 'game-panel__request', 'game-panel__request', ''],
		['Game#8 OfferDraw', 'game-panel__request', 'game-panel__request game-panel__request--theirs', ''],
		['server.draw()', 'game-panel__request', 'game-panel__request', 'Game#8 OfferDraw']
	]);
});

// Before, a request crossing yours left the button with all three looks at once, and a click then
// sent the request yet kept showing theirs. Now theirs is what shows, and a click accepts it.
test('both asking at once', async({page}) => {
	reply(START, 'Game#8 P A1');
	expect(await steps(page, ['server.undo()', 'Game#8 RequestUndo', 'server.undo()', 'server.draw()', 'Game#8 OfferDraw', 'server.draw()'])).toEqual([
		['server.undo()', 'game-panel__request game-panel__request--mine', 'game-panel__request', 'Game#8 RequestUndo'],
		['Game#8 RequestUndo', 'game-panel__request game-panel__request--theirs', 'game-panel__request', ''],
		['server.undo()', 'game-panel__request', 'game-panel__request', 'Game#8 RequestUndo'],
		['server.draw()', 'game-panel__request', 'game-panel__request game-panel__request--mine', 'Game#8 OfferDraw'],
		['Game#8 OfferDraw', 'game-panel__request', 'game-panel__request game-panel__request--theirs', ''],
		['server.draw()', 'game-panel__request', 'game-panel__request', 'Game#8 OfferDraw']
	]);
});

// an offer still open when the game ends goes with it; the next game starts with none
test('a game ending with a draw offered', async({page}) => {
	reply(START, 'Game#8 P A1');
	expect(await steps(page, ['Game#8 OfferDraw', 'Game#8 Over 0-R', 'server.draw()', START])).toEqual([
		['Game#8 OfferDraw', 'game-panel__request', 'game-panel__request game-panel__request--theirs', ''],
		['Game#8 Over 0-R', 'game-panel__request', null, ''],
		['server.draw()', 'game-panel__request', null, ''],
		[START, 'game-panel__request', 'game-panel__request', '']
	]);
});

test('watching: the buttons send nothing', async({page}) => {
	reply('Observe 9 carol dave 5 600 15 0 0 21 1 0 0 0 0 0', 'Game#9 P A1');
	expect(await steps(page, ['server.undo()', 'server.draw()', 'server.resign()', 'server.giveTime()', 'Game#9 OfferDraw'])).toEqual([
		['server.undo()', 'game-panel__request', 'game-panel__request', ''],
		['server.draw()', 'game-panel__request', 'game-panel__request', ''],
		['server.resign()', 'game-panel__request', 'game-panel__request', ''],
		['server.giveTime()', 'game-panel__request', 'game-panel__request', ''],
		['Game#9 OfferDraw', 'game-panel__request', 'game-panel__request game-panel__request--theirs', '']
	]);
});

test('resign and give time', async({page}) => {
	reply(START);
	expect(await steps(page, ['server.giveTime()', 'server.resign()'])).toEqual([
		['server.giveTime()', null, 'game-panel__request', 'Game#8 GiveTime'],
		['server.resign()', null, 'game-panel__request', 'Game#8 Resign']
	]);
});

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}
