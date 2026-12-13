/**
 * The New Game dialog: the seek its form sends, presets locking the form, the board size
 * choosing the piece counts, settings kept for next time, a scratch board, closing, and a seek
 * lost with the connection.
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
			sent.push(String(m).trim());
			if(String(m).startsWith('Login Guest')){reply('Welcome Guest1!');}
		});
	});
	await page.goto('/');
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	await expect.poll(() => socket).toBeTruthy();
	await page.evaluate(() => sessionStore.landing = false);
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
});

function reply(...lines){
	for(const line of lines){socket.send(Buffer.from(line));}
}

async function open(page){
	// the header's New Game button; its tooltip can cover it, so the click is dispatched
	await page.locator('#main-nav button', {hasText: 'New Game'}).dispatchEvent('click');
	await expect(page.locator('#creategamemodal.show')).toBeVisible();
}

const seeks = () => sent.filter((l) => l.startsWith('Seek '));

test('a lost connection takes your seek with it: Create works again once back', async({page}) => {
	await open(page);
	await page.locator('#createSeek').click();
	await expect(page.locator('#createSeek')).toBeDisabled();
	const first = socket;
	first.close();
	await open(page);
	await expect(page.locator('#createSeek')).toBeEnabled();
	await expect(page.locator('#removeSeek')).toBeHidden();
	// logged back in by itself, then a new seek goes out
	await expect.poll(() => socket, {timeout: 8000}).not.toBe(first);
	reply('Login or Register');
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	await open(page);
	await page.locator('#createSeek').click();
	await expect.poll(seeks).toHaveLength(2);
});

test('the form as it opens sends a 5x5 seek of 10 minutes and 20 seconds', async({page}) => {
	await open(page);
	await page.locator('#createSeek').click();
	await expect.poll(seeks).toEqual(['Seek 5 600 20 0 A 0 21 1 0 0 0 0 0']);
	await expect(page.locator('#creategamemodal')).toBeHidden();
	await expect(page.locator('#createSeek')).toBeDisabled();
	await expect(page.locator('#removeSeek')).not.toHaveAttribute('hidden');
});

test('every field goes into the seek', async({page}) => {
	await open(page);
	await page.locator('#opname').fill('bob!');
	await page.locator('#colorselect').selectOption('B');
	await page.locator('#gametype').selectOption('2');
	await page.locator('#boardsize').selectOption('6');
	await expect(page.locator('#piececount')).toHaveValue('30');
	await page.locator('#komiselect').selectOption('3');
	await page.locator('#timeselect').selectOption('900');
	await page.locator('#incselect').selectOption('2*n');
	await page.locator('#openingselect').selectOption('double black stack');
	await page.locator('#headingOne button').click();
	await page.locator('#triggerMove').selectOption('35');
	await page.locator('#timeAmount').selectOption('300');
	await page.locator('#capcount').fill('2');
	await page.locator('#createSeek').click();
	// unsafe characters are dropped from the opponent's name
	await expect.poll(seeks).toEqual(['Seek 6 900 2 1 B 3 30 2 1 0 35 300 1 bob']);
});

test('a preset fills and locks the form, asks for an opponent, and None brings back what was there', async({page}) => {
	await open(page);
	await page.locator('#boardsize').selectOption('4');
	await page.locator('#timeselect').selectOption('300');
	await page.locator('#preset').selectOption('league');
	for(const id of ['boardsize', 'piececount', 'capcount', 'komiselect', 'gametype', 'timeselect', 'incselect', 'triggerMove', 'timeAmount', 'openingselect']){
		await expect(page.locator('#' + id)).toBeDisabled();
	}
	await expect(page.locator('#colorselect')).toBeEnabled();
	await expect(page.locator('#boardsize')).toHaveValue('6');

	await page.locator('#preset').selectOption('none');
	await expect(page.locator('#boardsize')).toBeEnabled();
	await expect(page.locator('#boardsize')).toHaveValue('4');
	await expect(page.locator('#timeselect')).toHaveValue('300');
	await expect(page.locator('#piececount')).toHaveValue('15');

	await page.locator('#preset').selectOption('league');
	await page.locator('#createSeek').click();
	expect(seeks()).toEqual([]);
	await expect(page.locator('#alert-text')).toHaveText('Please fill in all required fields before creating a seek.');
	await page.locator('#opname').fill('carol');
	await page.locator('#createSeek').click();
	await expect.poll(seeks).toEqual(['Seek 6 600 20 0 A 4 30 1 0 1 0 0 0 carol']);
});

test('a seek\'s settings are there next time, and Reset clears them', async({page}) => {
	await open(page);
	await page.locator('#boardsize').selectOption('7');
	await page.locator('#komiselect').selectOption('4');
	await page.locator('#incselect').selectOption('1*n');
	await page.locator('#colorselect').selectOption('W');
	await page.locator('#createSeek').click();
	await expect.poll(seeks).toHaveLength(1);

	await page.reload();
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	const values = () => page.evaluate(() => ['boardsize', 'piececount', 'capcount', 'komiselect', 'incselect', 'colorselect'].map((id) => document.getElementById(id).value));
	expect(await values()).toEqual(['7', '40', '2', '4', '1*n', 'W']);

	await page.evaluate(() => sessionStore.landing = false);
	// a seek is made logged in
	await page.evaluate(() => sessionStore.guestLogIn());
	await expect.poll(() => page.evaluate(() => server.myname)).toBe('Guest1');
	await open(page);
	await page.locator('#reset-game-settings').click();
	expect(await values()).toEqual(['5', '21', '1', '0', '20', 'A']);
	expect(await page.evaluate(() => localStorage.getItem('current-game-settings'))).toBeNull();
});

test('a scratch board of the chosen size, pieces and opening', async({page}) => {
	await open(page);
	await page.locator('a[href="#play-scratch"]').click();
	await page.locator('#scratchBoardSize').selectOption('4');
	await expect(page.locator('#scratchPieceCount')).toHaveValue('15');
	await expect(page.locator('#scratchCapCount')).toHaveValue('0');
	await page.locator('#scratchCapCount').fill('1');
	await page.locator('#scratchOpeningSelect').selectOption('double black stack');
	await page.locator('#play-scratch button[type="submit"]').click();
	await expect(page.locator('#creategamemodal')).toBeHidden();
	expect(await page.evaluate(() => [gameData.is_scratch, gameData.size, gameData.pieces, gameData.capstones, gameData.opening])).toEqual([true, 4, 15, 1, 'double black stack']);
});

test('a challenge from the online list opens the form with the opponent filled in', async({page}) => {
	reply('OnlinePlayers ["Guest1","dora"]');
	await page.locator('#onlineplayers button').dispatchEvent('click');
	await expect(page.locator('#online-players-modal.show')).toBeVisible();
	await page.locator('#online-list button[title="Challenge dora"], #online-list button[data-original-title="Challenge dora"]').click();
	await expect(page.locator('#creategamemodal.show')).toBeVisible();
	await expect(page.locator('#online-players-modal')).toBeHidden();
	await expect(page.locator('#opname')).toHaveValue('dora');
});

for(const [how, close] of [
	['Escape', (page) => page.keyboard.press('Escape')],
	['the close button', (page) => page.locator('#creategamemodal .close').click()],
	['Cancel', (page) => page.locator('#create-game button', {hasText: 'Cancel'}).click()],
	['a click beside it', (page) => page.mouse.click(5, 5)]
]){
	test(`${how} closes the dialog`, async({page}) => {
		await open(page);
		await close(page);
		await expect(page.locator('#creategamemodal')).toBeHidden();
		// and it opens again
		await open(page);
	});
}

test('opened again just after closing, it stays open', async({page}) => {
	await open(page);
	// the browser's close event comes a moment after the dialog closes; here it comes late, once it is open again
	await page.evaluate(() => document.getElementById('creategamemodal').dispatchEvent(new Event('close')));
	await page.waitForTimeout(300);
	await expect(page.locator('#creategamemodal.show')).toBeVisible();
});

// a dialog sits above the whole page: a tooltip must be drawn above it, not behind
async function onTop(page, selector){
	const box = await page.locator(selector).boundingBox();
	return page.evaluate(({x, y, selector}) => !!document.elementFromPoint(x, y)?.closest(selector), {x: box.x + box.width / 2, y: box.y + box.height / 2, selector});
}

test('a help text\'s tooltip shows above the dialog', async({page}) => {
	await open(page);
	await page.locator('#opname').hover();
	await expect(page.locator('.tooltip')).toBeVisible();
	await expect(page.locator('.tooltip')).toContainText('Enter the name of another player');
	expect(await onTop(page, '.tooltip')).toBe(true);
});

// it was a popover behind an ⓘ button, and now hovers like the rest
test('the increment\'s help is a tooltip on its field', async({page}) => {
	await open(page);
	await page.locator('#incselect').hover();
	await expect(page.locator('.tooltip')).toContainText('The increment is the time added to your clock after each move.');
	await expect(page.locator('.tooltip b')).toHaveText(['n', 'n', '2n', '20']);
	expect(await onTop(page, '.tooltip')).toBe(true);
});

test('the advanced options open and shut, and stay as left when the dialog opens again', async({page}) => {
	const toggle = page.locator('#headingOne button');
	// waits out the slide, however long a busy machine takes
	const shows = async(open) => {
		await expect(toggle).toHaveAttribute('aria-expanded', String(open));
		await (open ? expect(page.locator('#triggerMove')).toBeVisible() : expect(page.locator('#triggerMove')).toBeHidden());
	};
	await page.evaluate(() => showDialog('creategamemodal'));
	await expect(page.locator('#creategamemodal.show')).toBeVisible();
	await shows(false);
	await toggle.click();
	await shows(true);
	await toggle.click();
	await shows(false);
	await toggle.click();
	await shows(true);
	await page.evaluate(() => hideDialog('creategamemodal'));
	await expect(page.locator('#creategamemodal')).toBeHidden();
	await page.evaluate(() => showDialog('creategamemodal'));
	await expect(page.locator('#creategamemodal.show')).toBeVisible();
	await shows(true);
});
