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
	await page.evaluate(() => hideElement('landing'));
	await page.evaluate(() => playtakSession.guestLogIn());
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
	expect(await steps(page, ['undoButton()', 'server.draw()', 'Game#8 P A1', 'undoButton()', 'undoButton()', 'server.draw()', 'server.draw()'])).toEqual([
		// nothing to undo before the first move
		['undoButton()', null, 'offer-draw', ''],
		['server.draw()', null, 'i-offered-draw', 'Game#8 OfferDraw'],
		['Game#8 P A1', 'request-undo', 'i-offered-draw', ''],
		['undoButton()', 'i-requested-undo', 'i-offered-draw', 'Game#8 RequestUndo'],
		['undoButton()', 'request-undo', 'i-offered-draw', 'Game#8 RemoveUndo'],
		['server.draw()', 'request-undo', 'offer-draw', 'Game#8 RemoveDraw'],
		['server.draw()', 'request-undo', 'i-offered-draw', 'Game#8 OfferDraw']
	]);
});

test('the opponent\'s requests, accepted', async({page}) => {
	reply(START, 'Game#8 P A1');
	expect(await steps(page, ['Game#8 RequestUndo', 'Game#8 RemoveUndo', 'Game#8 RequestUndo', 'undoButton()', 'Game#8 Undo', 'Game#8 OfferDraw', 'Game#8 RemoveDraw', 'Game#8 OfferDraw', 'server.draw()'])).toEqual([
		['Game#8 RequestUndo', 'opp-requested-undo', 'offer-draw', ''],
		['Game#8 RemoveUndo', 'request-undo', 'offer-draw', ''],
		['Game#8 RequestUndo', 'opp-requested-undo', 'offer-draw', ''],
		['undoButton()', 'request-undo', 'offer-draw', 'Game#8 RequestUndo'],
		['Game#8 Undo', 'request-undo', 'offer-draw', ''],
		['Game#8 OfferDraw', 'request-undo', 'opp-offered-draw', ''],
		['Game#8 RemoveDraw', 'request-undo', 'offer-draw', ''],
		['Game#8 OfferDraw', 'request-undo', 'opp-offered-draw', ''],
		['server.draw()', 'request-undo', 'offer-draw', 'Game#8 OfferDraw']
	]);
});

// Before, a request crossing yours left the button with all three looks at once, and a click then
// sent the request yet kept showing theirs. Now theirs is what shows, and a click accepts it.
test('both asking at once', async({page}) => {
	reply(START, 'Game#8 P A1');
	expect(await steps(page, ['undoButton()', 'Game#8 RequestUndo', 'undoButton()', 'server.draw()', 'Game#8 OfferDraw', 'server.draw()'])).toEqual([
		['undoButton()', 'i-requested-undo', 'offer-draw', 'Game#8 RequestUndo'],
		['Game#8 RequestUndo', 'opp-requested-undo', 'offer-draw', ''],
		['undoButton()', 'request-undo', 'offer-draw', 'Game#8 RequestUndo'],
		['server.draw()', 'request-undo', 'i-offered-draw', 'Game#8 OfferDraw'],
		['Game#8 OfferDraw', 'request-undo', 'opp-offered-draw', ''],
		['server.draw()', 'request-undo', 'offer-draw', 'Game#8 OfferDraw']
	]);
});

// an offer still open when the game ends goes with it; the next game starts with none
test('a game ending with a draw offered', async({page}) => {
	reply(START, 'Game#8 P A1');
	expect(await steps(page, ['Game#8 OfferDraw', 'Game#8 Over 0-R', 'server.draw()', START])).toEqual([
		['Game#8 OfferDraw', 'request-undo', 'opp-offered-draw', ''],
		['Game#8 Over 0-R', 'request-undo', null, ''],
		['server.draw()', 'request-undo', null, ''],
		[START, 'request-undo', 'offer-draw', '']
	]);
});

test('watching: the buttons send nothing', async({page}) => {
	reply('Observe 9 carol dave 5 600 15 0 0 21 1 0 0 0 0 0', 'Game#9 P A1');
	expect(await steps(page, ['undoButton()', 'server.draw()', 'server.resign()', 'server.giveTime()', 'Game#9 OfferDraw'])).toEqual([
		['undoButton()', 'request-undo', 'offer-draw', ''],
		['server.draw()', 'request-undo', 'offer-draw', ''],
		['server.resign()', 'request-undo', 'offer-draw', ''],
		['server.giveTime()', 'request-undo', 'offer-draw', ''],
		['Game#9 OfferDraw', 'request-undo', 'opp-offered-draw', '']
	]);
});

test('resign and give time', async({page}) => {
	reply(START);
	expect(await steps(page, ['server.giveTime()', 'server.resign()'])).toEqual([
		['server.giveTime()', null, 'offer-draw', 'Game#8 GiveTime'],
		['server.resign()', null, 'offer-draw', 'Game#8 Resign']
	]);
});

// the client reads every message as a Blob, as the real server sends them
function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}
