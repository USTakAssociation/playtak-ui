/**
 * Mouse input on the 3D board. OrbitControls listens on the same canvas as the
 * board's own click handling, so a click must still place a stone and a drag
 * must still rotate the view without making a move. Moves are animated, so the
 * checks look at where pieces end up on screen, not only at the game state.
 */

import {test, expect}from '@playwright/test';

let errors;

test.beforeEach(async({page}) => {
	errors = [];
	// animation frames throw outside any awaited call, so collect them here
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	// the default page is a scratch board behind the landing panel
	await page.evaluate(() => sessionStore.landing = false);
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

const clickSquare = async(page, name) => {
	const {x, y} = await page.evaluate((n) => boardProbe.toScreen(boardProbe.square(n).position), name);
	await page.mouse.click(x, y);
};

test('clicking a square places a stone on it', async({page}) => {
	await clickSquare(page, 'c3');
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(1);
	// the stone must finish its animation on the square, not stay in the reserve
	await expect.poll(() => page.evaluate(() => {
		const s = boardProbe.square('c3');
		const p = boardProbe.stack('c3').at(-1)?.mesh.position;
		return p ? [Math.round(p.x - s.position.x), Math.round(p.z - s.position.z)] : null;
	})).toEqual([0, 0]);
});

test('clicking a reserve stone lifts the selected stone', async({page}) => {
	const yBefore = await page.evaluate(() => boardProbe.pieces().map((p) => p.mesh.position.y));
	// any reserve flat will do: on the first turn the click selects the opponent's swapped stone
	const {x, y} = await page.evaluate(() => boardProbe.toScreen(boardProbe.pieces().find((p) => !p.square && !p.cap && p.white).mesh.position));
	await page.mouse.click(x, y);
	await expect.poll(() => page.evaluate((before) => {
		const i = boardProbe.pieces().findIndex((p) => p.mesh === boardProbe.selected()?.mesh);
		return i < 0 ? null : boardProbe.pieces()[i].mesh.position.y - before[i];
	}, yBefore)).toBeGreaterThan(0);
});

test('dragging rotates the view without making a move', async({page}) => {
	const before = await page.evaluate(() => boardProbe.three.camera.position.toArray());
	// start at the bottom middle of the canvas, below the board
	const box = await page.locator('#gamecanvas').boundingBox();
	const start = {x: box.x + box.width * 0.5, y: box.y + box.height * 0.9};
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(start.x + 200, start.y, {steps: 10});
	await page.mouse.up();
	const after = await page.evaluate(() => boardProbe.three.camera.position.toArray());
	expect(after).not.toEqual(before);
	expect(await page.evaluate(() => gameData.move_count)).toBe(0);
});

test('a horizontal drag turns the view at the r110 speed', async({page}) => {
	const box = await page.locator('#gamecanvas').boundingBox();
	const before = await page.evaluate(() => boardProbe.three.controls.getAzimuthalAngle());
	const start = {x: box.x + box.width * 0.5, y: box.y + box.height * 0.9};
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(start.x + 100, start.y, {steps: 10});
	await page.mouse.up();
	const turned = Math.abs(await page.evaluate(() => boardProbe.three.controls.getAzimuthalAngle()) - before);
	// r110 turned 2π per canvas width dragged
	expect(turned).toBeCloseTo(2 * Math.PI * 100 / box.width, 2);
});

const wheelInputs = {'a mouse notch': [100], 'a fast mouse notch': [400], 'a 30px trackpad swipe': [10, 10, 10]};
for(const name in wheelInputs){
	const deltas = wheelInputs[name];
	test(`${name} zooms one r110 step`, async({page}) => {
		const box = await page.locator('#gamecanvas').boundingBox();
		await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.9);
		const distance = () => page.evaluate(() => boardProbe.three.camera.position.distanceTo(boardProbe.three.controls.target));
		const before = await distance();
		for(const d of deltas){await page.mouse.wheel(0, d);}
		await expect.poll(async() => await distance() / before).toBeCloseTo(1 / 0.95, 4);
	});
}

test('without WebGL2 the page falls back to the 2D board', async({browser}) => {
	const page = await browser.newPage();
	await page.addInitScript(() => {
		const getContext = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function(type, ...args){
			return type === 'webgl2' ? null : getContext.call(this, type, ...args);
		};
	});
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	const pageErrors = [];
	page.on('pageerror', (e) => pageErrors.push(e.message));
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	expect(await page.evaluate(() => is2DBoard)).toBe(true);
	expect(pageErrors).toEqual([]);
	await page.close();
});

test('every piece keeps casting a shadow after a move', async({page}) => {
	await clickSquare(page, 'c3');
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(1);
	await page.waitForTimeout(500);
	expect(await page.evaluate(() => boardProbe.pieces().filter((p) => !p.mesh.castShadow).length)).toBe(0);
});

test('a stone resting on the board has a contact shadow, hidden while it is lifted', async({page}) => {
	await clickSquare(page, 'c3');
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(1);
	const visible = (lift) => page.evaluate((lift) => {
		const stone = boardProbe.stack('c3').at(-1);
		stone.mesh.position.y += lift;
		boardProbe.updateShadows();
		stone.mesh.position.y -= lift;
		return stone.shadow?.visible ?? false;
	}, lift);
	await expect.poll(() => visible(0)).toBe(true);
	expect(await visible(60)).toBe(false);
});

test('a stone\'s contact shadow is drawn on top of the board overlay, not under it', async({page}) => {
	await clickSquare(page, 'c3');
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(1);
	// the overlay and the stone's landing both finish after the click returns
	await expect.poll(() => page.evaluate(() => {
		boardProbe.updateShadows();
		const patch = boardProbe.stack('c3').at(-1)?.shadow;
		const {overlay} = boardProbe.three;
		if(!overlay?.parent || !patch?.visible){return null;}
		return patch.position.y >= overlay.position.y + overlay.geometry.parameters.height / 2;
	})).toBe(true);
});

test('stepping through the move history does not pile up contact shadows', async({page}) => {
	await clickSquare(page, 'c3');
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(1);
	await clickSquare(page, 'c4');
	await expect.poll(() => page.evaluate(() => gameData.move_count)).toBe(2);
	// every contact shadow in the scene belongs to a piece on the board, so none is left behind
	const orphans = () => page.evaluate(() => {
		boardProbe.updateShadows();
		const owned = new Set(boardProbe.pieces().map((p) => p.shadow));
		const {scene, boardShadow} = boardProbe.three;
		return scene.children.filter((o) => o.material?.map?.isCanvasTexture && o !== boardShadow && !owned.has(o)).length;
	});
	for(let i = 0; i < 3; i++){
		await page.evaluate(() => {previousMove(); previousMove(); nextMove(); nextMove();});
		await page.waitForTimeout(100);
	}
	expect(await orphans()).toBe(0);
});

test('loading a position keeps the table and fill lights', async({page}) => {
	const scenery = () => page.evaluate(() => {
		const types = [];
		const {scene, table} = boardProbe.three;
		scene.traverse((o) => {if(o.isLight){types.push(o.type);}});
		return [types.sort(), scene.children.includes(table)];
	});
	const before = await scenery();
	await page.evaluate(() => {
		load('x5/x5/x,1,12121,2,x/x5/x5 1 6');
	});
	expect(await page.evaluate(() => boardProbe.stack('c3').length)).toBe(5);
	expect(await scenery()).toEqual(before);
});

test('the lighting sliders set the lights and are kept across reloads', async({page}) => {
	const lights = () => page.evaluate(() => {
		const {sun, fill} = boardProbe.three;
		return [sun.intensity, fill.intensity, ...sun.position.toArray().map(Math.round)].map((n) => +n.toFixed(4));
	});
	const [main, fill] = await page.evaluate(() => [boardProbe.three.sun.intensity, boardProbe.three.fill.intensity]);
	// the settings panel is closed; drag the sliders by setting them and firing their input event
	const drag = (id, value) => page.locator(id).evaluate((el, v) => {
		el.value = v;
		el.dispatchEvent(new Event('input'));
	}, value);
	await drag('#light-brightness-slider', '150');
	await drag('#light-shadow-slider', '300');
	await drag('#light-angle-slider', '60');
	await drag('#light-direction-slider', '90');
	// brightness scales every light; shadow strength divides only the fill;
	// the light tilts 60° from overhead towards +x, at the same distance (600)
	const expected = [+(main * 1.5).toFixed(4), +(fill * 1.5 / 3).toFixed(4), 520, 300, 0];
	expect(await lights()).toEqual(expected);
	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	await expect.poll(lights).toEqual(expected);
	await expect(page.locator('#light-shadow-value')).toHaveText('300%');
	await expect(page.locator('#light-angle-value')).toHaveText('60°');
});

test('the top light sliders are kept across reloads, and the shadow light settings hide with shadows off', async({page}) => {
	await page.evaluate(() => {
		playtakSettings.setLight('point', Number('5'));
		playtakSettings.setLight('height', Number('400'));
	});
	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	const top = () => page.evaluate(() => [boardProbe.three.top.position.y, boardProbe.lighting().point]);
	await expect.poll(top).toEqual([400, 5]);
	await expect(page.locator('#light-point-value')).toHaveText('5×');
	const hidden = () => page.evaluate(() => document.getElementById('shadow-light-settings').hidden);
	expect(await hidden()).toBe(false);
	await page.evaluate(() => playtakSettings.set('shadows', false));
	expect(await hidden()).toBe(true);
	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	expect(await hidden()).toBe(true);
});

test('Reset lighting puts every lighting setting back to its default', async({page}) => {
	const state = () => page.evaluate(() => {
		const l = boardProbe.lighting();
		return [l.brightness, l.shadow, l.angle, l.direction, l.point, l.height, l.followsCamera,
			document.getElementById('light-angle-value').textContent,
			JSON.stringify(playtakSettings.get('lighting')), playtakSettings.get('shadows')];
	});
	const defaults = await state();
	await page.evaluate(() => {
		playtakSettings.setLight('brightness', Number('150'));
		playtakSettings.setLight('shadow', Number('200'));
		playtakSettings.setLight('angle', Number('45'));
		playtakSettings.setLight('direction', Number('90'));
		playtakSettings.setLight('point', Number('5'));
		playtakSettings.setLight('height', Number('400'));
		playtakSettings.set('lightFollowsCamera', true);
		playtakSettings.set('shadows', false);
	});
	expect(await state()).not.toEqual(defaults);
	// the settings panel is closed, so click the hidden button from the page
	await page.locator('button', {hasText: 'Reset lighting'}).evaluate((b) => b.click());
	expect(await state()).toEqual([1, 1, 0, 0, 1, 800, false, '0°', defaults[8], true]);
	expect(await state()).toEqual(defaults);
});

test('warmth, softness, fill, table, tone mapping and shadow quality reach the scene, are kept, and reset', async({page}) => {
	const state = () => page.evaluate(() => {
		const {sun, fill, table, renderer} = boardProbe.three;
		return [+sun.color.b.toFixed(2), sun.shadow.radius, +(fill.intensity / boardProbe.lighting().fillBase).toFixed(2),
			table.material.color.r, renderer.toneMapping, renderer.toneMappingExposure, sun.shadow.mapSize.x];
	});
	const defaults = await state();
	expect(defaults).toEqual([1, 6, 1, 0.75, 0, 1, 2048]);
	await page.evaluate(() => {
		playtakSettings.setLight('warmth', Number('100'));
		playtakSettings.setLight('softness', Number('12'));
		playtakSettings.setLight('fill', Number('200'));
		playtakSettings.setLight('table', Number('50'));
		playtakSettings.setLight('exposure', Number('150'));
		playtakSettings.set('toneMapping', 'ACESFilmicToneMapping');
		playtakSettings.set('shadowMapSize', 4096);
	});
	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	const changed = [0.65, 12, 2, 0.5, 4, 1.5, 4096];
	await expect.poll(state).toEqual(changed);
	await expect(page.locator('#tone-mapping-select')).toHaveValue('ACESFilmicToneMapping');
	// exposure does nothing without tone mapping, so it is only shown with it
	expect(await page.evaluate(() => document.getElementById('exposure-row').hidden)).toBe(false);
	await page.evaluate(() => playtakSettings.set('toneMapping', 'NoToneMapping'));
	expect(await page.evaluate(() => document.getElementById('exposure-row').hidden)).toBe(true);
	await page.evaluate(() => playtakSettings.set('toneMapping', 'ACESFilmicToneMapping'));
	await expect(page.locator('#shadow-quality-select')).toHaveValue('4096');
	// shadow quality is a performance setting, so Reset lighting leaves it
	await page.locator('button', {hasText: 'Reset lighting'}).evaluate((b) => b.click());
	expect(await state()).toEqual([...defaults.slice(0, 6), 4096]);
	// nothing of the lighting is saved once it is back on its defaults
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playtak.settings')).values.lighting)).toBeUndefined();
});

test('settings export to a file and import back, but an import never touches the login', async({page}) => {
	await page.evaluate(() => {
		playtakSettings.setLight('angle', 45);
		localStorage.setItem('usr', 'someone');
	});
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.locator('button', {hasText: 'Export settings'}).evaluate((b) => b.click())
	]);
	expect(download.suggestedFilename()).toBe('playtak-settings.json');
	const exported = JSON.parse(await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()));
	expect(exported.version).toBe(1);
	expect(exported.values.lighting.angle).toBe(45);
	expect(exported.values.usr).toBeUndefined();
	// the look settings are in it on their defaults too
	expect([exported.values.lighting.softness, exported.values.toneMapping, exported.values.shadows]).toEqual([6, 'NoToneMapping', true]);

	// a shared file replaces every setting, and its login is ignored; a file from before version 1 still reads
	const shared = {light_direction: '90', usr: 'intruder', token: 'x'};
	await Promise.all([
		page.waitForEvent('load'),
		page.locator('#import-settings-input').setInputFiles({
			name: 'shared.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(shared))
		})
	]);
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	expect(await page.evaluate(() => [playtakSettings.get('lighting').angle, playtakSettings.get('lighting').direction, localStorage.getItem('usr'), localStorage.getItem('token')]))
		.toEqual([0, 90, 'someone', null]);
	expect(await page.evaluate(() => boardProbe.lighting().direction)).toBe(90);
});

test('switching to 2D and back before any game clock has arrived throws no error', async({page}) => {
	await page.evaluate(() => setBoardMode('2d'));
	await page.waitForTimeout(500);
	await page.evaluate(() => setBoardMode('3d'));
	await page.waitForTimeout(500);
	// afterEach fails the test on any page error
});

test('a page that starts on the 2D board, as phones do, switches to 3D', async({page}) => {
	await page.evaluate(() => playtakSettings.set('board2D', true));
	await page.reload();
	await page.waitForLoadState('networkidle');
	// the 3D board was never built, so nothing it sets up may be needed to tear the 2D one down
	await page.evaluate(() => setBoardMode('3d'));
	expect(await page.evaluate(() => [getComputedStyle(document.getElementById('gamecanvas')).display, boardProbe.pieces().length])).toEqual(['block', 44]);
});

test('switching back to 3D shows the game straight away, with one render loop', async({page}) => {
	await page.evaluate(() => {
		load('[Size "5"]\n1. a1 e5 2. c3 c2');
		setBoardMode('2d');
	});
	await page.waitForTimeout(500);
	// the game is on the board as soon as the switch returns, not after a delay that shows an empty board first
	expect(await page.evaluate(async() => {
		await setBoardMode('3d');
		return boardProbe.pieces().filter((p) => p.square).length;
	})).toBe(4);
	const framesPerSecond = await page.evaluate(() => new Promise((resolve) => {
		let frames = 0;
		const raf = window.requestAnimationFrame;
		window.requestAnimationFrame = (f) => raf((t) => {
			if(f === boardProbe.loop){frames++;}
			f(t);
		});
		setTimeout(() => {
			window.requestAnimationFrame = raf;
			resolve(frames);
		}, 1000);
	}));
	// one loop runs once a frame; a second loop would double it
	// none would leave it at 0
	expect(framesPerSecond).toBeGreaterThan(0);
	expect(framesPerSecond).toBeLessThan(90);
});

test('Reset all settings forgets every setting but keeps the login, the game and uploads', async({page}) => {
	await page.evaluate(() => {
		playtakSettings.setLight('angle', 45);
		playtakSettings.set('pieceSize', 70);
		localStorage.setItem('usr', 'someone');
		localStorage.setItem('customPieces', '["my pieces"]');
		localStorage.setItem('piece-texture:my pieces', 'data:image/png;base64,');
	});
	page.once('dialog', (d) => d.accept());
	await Promise.all([
		page.waitForEvent('load'),
		page.locator('button', {hasText: 'Reset all settings'}).evaluate((b) => b.click())
	]);
	await page.waitForFunction(() => typeof boardProbe === 'object');
	expect(await page.evaluate(() => [localStorage.getItem('playtak.settings'), ...['usr', 'customPieces', 'piece-texture:my pieces'].map((k) => localStorage.getItem(k))]))
		.toEqual(['{"version":1,"values":{}}', 'someone', '["my pieces"]', 'data:image/png;base64,']);
	expect(await page.evaluate(() => boardProbe.lighting().angle)).toBe(0);
});

test('with Light Follows Camera on, the light turns with the view and the setting is kept', async({page}) => {
	await page.evaluate(() => {
		playtakSettings.setLight('angle', Number(45));
		playtakSettings.set('lightFollowsCamera', true);
	});
	// the light's and the camera's turn around the board, which match when the direction setting is 0
	const turns = () => page.evaluate(() => {
		const {sun, controls} = boardProbe.three;
		return [Math.atan2(sun.position.x, sun.position.z), controls.getAzimuthalAngle()].map((a) => +a.toFixed(2));
	});
	const box = await page.locator('#gamecanvas').boundingBox();
	const start = {x: box.x + box.width * 0.5, y: box.y + box.height * 0.9};
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(start.x + 200, start.y, {steps: 10});
	await page.mouse.up();
	await expect.poll(async() => {
		const [light, view] = await turns();
		return view !== 0 && light === view;
	}).toBe(true);
	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	await expect(page.locator('#light-follows-camera-checkbox')).toBeChecked();
	expect(await page.evaluate(() => boardProbe.lighting().followsCamera)).toBe(true);
});

test('every piece stays inside the shadow light\'s view, whichever way the light is turned', async({page}) => {
	expect(await page.evaluate(() => {
		return [[0, 0], [20, 240], [60, 45]].map(([angle, direction]) => {
			playtakSettings.setLight('angle', Number(angle));
			playtakSettings.setLight('direction', Number(direction));
			// the view three.js gives the shadow camera when it renders the shadows
			const {sun, THREE} = boardProbe.three;
			const cam = sun.shadow.camera;
			cam.position.copy(sun.position);
			cam.lookAt(sun.target.position);
			cam.updateMatrixWorld();
			const corner = new THREE.Vector3();
			return boardProbe.pieces().filter(({mesh}) => {
				const box = new THREE.Box3().setFromObject(mesh);
				return [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
					corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam);
					return Math.max(Math.abs(corner.x), Math.abs(corner.y), Math.abs(corner.z)) > 1;
				});
			}).length;
		});
	})).toEqual([0, 0, 0]);
});

test('a tall stack\'s whole shadow on the table stays inside the shadow light\'s view', async({page}) => {
	expect(await page.evaluate(() => [80, 210].map((direction) => {
		playtakSettings.setLight('angle', Number(60));
		playtakSettings.setLight('direction', Number(direction));
		// as tall as a 26-piece stack
		const piece = boardProbe.pieces()[0].mesh;
		piece.position.set(0, 400, 0);
		boardProbe.updateShadows();
		const {sun, THREE} = boardProbe.three;
		const cam = sun.shadow.camera;
		cam.position.copy(sun.position);
		cam.lookAt(sun.target.position);
		cam.updateMatrixWorld();
		// where the light past the piece's top lands on the table
		const box = new THREE.Box3().setFromObject(piece);
		const down = sun.position.clone().negate().normalize();
		const tip = new THREE.Vector3(box.max.x, box.max.y, box.max.z);
		tip.addScaledVector(down, (tip.y + boardProbe.sizes.tableHeight) / -down.y).project(cam);
		return Math.max(Math.abs(tip.x), Math.abs(tip.y), Math.abs(tip.z)) <= 1;
	}))).toEqual([true, true]);
});

test('the board has a contact shadow on the table, sized to the board', async({page}) => {
	await page.waitForTimeout(500);
	expect(await page.evaluate(() => {
		boardProbe.updateShadows();
		const {boardShadow: s, scene} = boardProbe.three;
		const {square, border, boardShadowMargin} = boardProbe.sizes;
		return [s.visible, s.parent === scene, Math.round(s.scale.x - boardShadowMargin * 2), gameData.size * square + border * 2];
	})).toEqual([true, true, 5 * 90 + 30 * 2, 5 * 90 + 30 * 2]);
});
