/**
 * Board settings chosen in the settings panel must survive a reload: in
 * localStorage, in the settings inputs, and on the rendered board.
 */

import {test, expect}from '@playwright/test';

async function open(page){
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	// border text is built after its font loads
	await page.waitForTimeout(1000);
}

function readColors(page){
	return page.evaluate(() => ({
		storedBorder: playtakSettings.get('borderColor') ?? undefined,
		storedLetter: playtakSettings.get('letterColor') ?? undefined,
		borderInput: document.getElementById('borderColor').value,
		letterInput: document.getElementById('letterColor').value,
		borderOnBoard: boardProbe.look().border,
		letterOnBoard: boardProbe.look().letter
	}));
}

test.beforeEach(async({page}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
});

test('first visit uses the default overlay colors', async({page}) => {
	await open(page);
	const defaults = await page.evaluate(() => [boardDefaults.borderColor, boardDefaults.letterColor]);
	const c = await readColors(page);
	expect([c.borderInput, c.letterInput]).toEqual(defaults);
	expect([c.borderOnBoard, c.letterOnBoard]).toEqual(defaults);
});

for(const overlay of [null, 'aaron', 'none']){
	test(`border and letter colors survive a reload (overlay: ${overlay ?? 'never chosen'})`, async({page}) => {
		await open(page);
		if(overlay){await page.evaluate((id) => document.getElementById(`${id}_overlay`).click(), overlay);}
		await setColorsAndReload(page);
	});
}

async function setColorsAndReload(page){
	await page.evaluate(() => {
		// as the color pickers report a choice
		for(const [id, color] of [['borderColor', '#ff0000'], ['letterColor', '#00ff00']]){
			const input = document.getElementById(id);
			input.value = color;
			input.dispatchEvent(new Event('input'));
		}
	});
	const expected = {
		storedBorder: '#ff0000', storedLetter: '#00ff00',
		borderInput: '#ff0000', letterInput: '#00ff00',
		borderOnBoard: '#ff0000', letterOnBoard: '#00ff00'
	};
	expect(await readColors(page)).toEqual(expected);

	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	await page.waitForTimeout(1000);
	expect(await readColors(page)).toEqual(expected);
}
