/**
 * Custom .glb pieces uploaded in the settings panel: they replace the built-in pieces of
 * their colour, fit the built-in pieces' slots, stay clickable, and survive a reload.
 */

import {test, expect}from '@playwright/test';
import {makeGLB}from '../helpers/glb.js';

let errors;

test.beforeEach(async({page}) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.stack || e.message));
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	await page.routeWebSocket(/.*/, () => {});
	await open(page);
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

async function open(page){
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.waitForFunction(() => typeof boardProbe === 'object');
	await page.evaluate(() => sessionStore.landing = false);
}

function chooseFile(page, colour, name, objects){
	return page.locator(`#custom-pieces-${colour}`).setInputFiles({
		name, mimeType: 'model/gltf-binary', buffer: Buffer.from(makeGLB(objects))
	});
}

// Upload and wait until the file is saved and on the board, which happens after the input's change event returns.
async function upload(page, colour, name, objects){
	await chooseFile(page, colour, name, objects);
	await expect(page.locator(`#custom-pieces-${colour}-name`)).toHaveText(name);
}

const fullSet = [
	{name: 'flat', size: [4, 1, 4]},
	{name: 'wall', size: [4, 4, 1]},
	// tall and thin, so the cap is limited by its 2× height
	{name: 'cap', size: [1, 4, 1]}
];

// Sizes of the drawn model and the built-in mesh of the first piece matching `which`, in world space.
function measure(page, which){
	return page.evaluate((src) => {
		const {mesh: piece, model} = boardProbe.pieces().find(new Function('p', 'return ' + src));
		const {THREE} = boardProbe.three;
		const round = (box) => ({
			min: box.min.toArray().map(Math.round), max: box.max.toArray().map(Math.round)
		});
		piece.updateMatrixWorld(true);
		return {
			layer: piece.layers.mask,
			hitbox: round(new THREE.Box3().setFromBufferAttribute(piece.geometry.attributes.position).applyMatrix4(piece.matrixWorld)),
			model: model ? round(new THREE.Box3().setFromObject(model)) : null
		};
	}, which);
}

const whiteFlat = '!p.square && !p.cap && p.white';
const blackFlat = '!p.square && !p.cap && !p.white';
const whiteCap = '!p.square && p.cap && p.white';
const lifted = 'p.mesh === boardProbe.selected()?.mesh';

// Past the opening, so walls are allowed, lift white's next reserve flat. Returns a right click, which turns it.
async function liftWhiteFlat(page){
	await page.evaluate(() => {
		load('[Size "5"]\n\n1. a1 e5');
	});
	await page.waitForTimeout(500);
	const {x, y} = await page.evaluate(() => boardProbe.toScreen(boardProbe.nextFromReserve(true).mesh.position));
	await page.mouse.click(x, y);
	await expect.poll(() => page.evaluate(() => boardProbe.selected()?.white)).toBe(true);
	await page.evaluate(() => boardProbe.whenIdle());
	return async() => {
		await page.mouse.click(x, y, {button: 'right'});
		await page.evaluate(() => boardProbe.whenIdle());
	};
}

test('a flat fills the built-in flat\'s box, and the other colour is unchanged', async({page}) => {
	await upload(page, 'white', 'set.glb', fullSet);
	await expect(page.locator('#custom-pieces-white-name')).toHaveText('set.glb');
	await expect(page.locator('#custom-pieces-white-upload')).toHaveCSS('display', 'none');

	const flat = await measure(page, whiteFlat);
	expect(flat.layer).toBe(2); // layer 1 only: not drawn, still clickable
	expect(flat.model).toEqual(flat.hitbox);

	const other = await measure(page, blackFlat);
	expect([other.layer, other.model]).toEqual([1, null]);
});

test('a cap keeps its proportions, standing on the cap\'s base up to twice as tall', async({page}) => {
	await upload(page, 'white', 'set.glb', fullSet);
	const cap = await measure(page, whiteCap);
	const height = cap.model.max[1] - cap.model.min[1];
	const width = cap.model.max[0] - cap.model.min[0];
	expect(cap.model.min[1]).toBe(cap.hitbox.min[1]);
	expect(height).toBe(132);
	expect(width).toBe(33);
});

test('clicking the part of a tall cap above the built-in cap picks the cap', async({page}) => {
	await upload(page, 'white', 'set.glb', fullSet);
	const point = await page.evaluate((src) => {
		const {mesh: cap, model} = boardProbe.pieces().find(new Function('p', 'return ' + src));
		const {THREE} = boardProbe.three;
		const box = new THREE.Box3().setFromObject(model);
		// near the top of the model, well above the built-in cap
		const y3d = box.max.y - 10;
		return {...boardProbe.toScreen(new THREE.Vector3(cap.position.x, y3d, cap.position.z)), capTop: cap.position.y + boardProbe.sizes.capHeight / 2, y3d};
	}, whiteCap);
	expect(point.y3d).toBeGreaterThan(point.capTop);
	await page.mouse.move(point.x, point.y);
	expect(await page.evaluate((src) => {
		return boardProbe.pick()?.piece?.mesh === boardProbe.pieces().find(new Function('p', 'return ' + src)).mesh;
	}, whiteCap)).toBe(true);
});

test('a standing stone shows the wall model upright, and the flat model again when flattened', async({page}) => {
	await upload(page, 'white', 'set.glb', fullSet);
	// square to the axes, so the wall's thickness shows in its size
	await page.evaluate(() => playtakSettings.set('diagonalWalls', false));
	const shape = () => page.evaluate(() => {
		const {mesh, model} = boardProbe.selected();
		const {THREE} = boardProbe.three;
		mesh.updateMatrixWorld(true);
		return new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).toArray().map(Math.round);
	});
	const turn = await liftWhiteFlat(page);
	await turn();
	expect(await page.evaluate(() => boardProbe.selected().wall)).toBe(true);
	await expect.poll(shape).toEqual([60, 60, 15]);
	await turn();
	expect(await page.evaluate(() => boardProbe.selected().wall)).toBe(false);
	await expect.poll(shape).toEqual([60, 15, 60]);
});

test('without a wall model, the flat model is stood up like the built-in stone', async({page}) => {
	await upload(page, 'white', 'flat.glb', [{name: 'flat', size: [4, 1, 4]}]);
	await (await liftWhiteFlat(page))();
	expect(await page.evaluate(() => boardProbe.selected().wall)).toBe(true);
	const wall = await measure(page, lifted);
	expect(wall.model).toEqual(wall.hitbox);
});

test('a cap-only file replaces only the cap', async({page}) => {
	await upload(page, 'white', 'cap.glb', [{name: 'cap', size: [1, 1, 1]}]);
	expect((await measure(page, whiteCap)).model).not.toBe(null);
	expect((await measure(page, whiteFlat)).model).toBe(null);
});

test('the file is kept across reloads until removed', async({page}) => {
	await upload(page, 'black', 'dark.glb', fullSet);
	await open(page);
	await expect(page.locator('#custom-pieces-black-name')).toHaveText('dark.glb');
	await expect.poll(async() => (await measure(page, blackFlat)).model).not.toBe(null);

	await page.evaluate(() => removeCustomPieces('black'));
	await expect(page.locator('#custom-pieces-black-upload')).toHaveCSS('display', 'block');
	expect((await measure(page, blackFlat)).model).toBe(null);
	await open(page);
	await page.waitForTimeout(500);
	expect((await measure(page, blackFlat)).model).toBe(null);
	await expect(page.locator('#custom-pieces-black-upload')).toHaveCSS('display', 'block');
});

test('a file without flat, wall or cap is refused and not saved', async({page}) => {
	await chooseFile(page, 'white', 'cube.glb', [{name: 'Cube', size: [1, 1, 1]}]);
	await expect(page.locator('#alert-text')).toHaveText('Could not use cube.glb: no object named flat, wall or cap; the file has: Cube, Cube-box');
	await expect(page.locator('#custom-pieces-white-upload')).toHaveCSS('display', 'block');
	expect((await measure(page, whiteFlat)).model).toBe(null);
});

test('a .glb chosen in the texture upload is refused with a pointer to Custom 3D Pieces', async({page}) => {
	await page.locator('#piecetexture').setInputFiles({
		name: 'cap.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(makeGLB([{name: 'cap', size: [1, 1, 1]}]))
	});
	await expect(page.locator('#alert-text')).toHaveText('cap.glb is not an image; 3D models (.glb) go in Custom 3D Pieces');
	expect(await page.evaluate(() => localStorage.customPieces ?? null)).toBe(null);
});

test('a texture named like a saved setting is kept apart from it, and an older upload moves to its own key', async({page}) => {
	// a 1x1 PNG
	const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
	await page.evaluate(() => {
		localStorage.token = 'the kept login';
		localStorage.customPieces = '["older"]';
		localStorage.older = 'data:image/png;base64,iVBORw0KGgo=';
	});
	await open(page);
	expect(await page.evaluate(() => [localStorage.older ?? null, localStorage['piece-texture:older']])).toEqual([null, 'data:image/png;base64,iVBORw0KGgo=']);
	await page.locator('#piecetexture').setInputFiles({name: 'token.png', mimeType: 'image/png', buffer: png});
	await expect.poll(() => page.evaluate(() => localStorage['piece-texture:token'] ?? '')).toMatch(/^data:image\/png/);
	expect(await page.evaluate(() => [localStorage.token, JSON.parse(localStorage.customPieces)])).toEqual(['the kept login', ['older', 'token']]);
});

test('a piece texture that fails to load does not stop the others from applying', async({page}) => {
	// a texture style saved before uploads were checked, holding a file that is not an image
	await page.evaluate(() => {
		localStorage.customPieces = '["broken"]';
		localStorage.broken = 'data:model/gltf-binary;base64,Z2xURgIAAAA=';
		localStorage.piece_style_white3 = 'broken';
		localStorage.set_custom_piece_white = 'broken';
	});
	await open(page);
	await page.evaluate(() => document.getElementById('black_black_bloom_piece').click());
	await expect.poll(() => page.evaluate(() => {
		const flat = boardProbe.pieces().find((p) => !p.cap && !p.white);
		return flat.mesh.material.map?.image?.src ?? '';
	})).toMatch(/black_bloom\.webp$/);
});

test('pieces with a custom model get no contact shadow; their own shadow outlines them', async({page}) => {
	await upload(page, 'white', 'cap.glb', [{name: 'cap', size: [1, 2, 1]}]);
	expect(await page.evaluate(() => {
		boardProbe.updateShadows();
		const visible = (p) => p.shadow?.visible ?? false;
		const cap = boardProbe.pieces().find((p) => p.cap && p.white);
		const otherCap = boardProbe.pieces().find((p) => p.cap && !p.white);
		return [visible(cap), visible(otherCap)];
	})).toEqual([false, true]);
});

test('loading a custom model leaves the lighting of the board and built-in pieces unchanged', async({page}) => {
	const square = () => page.evaluate(async() => {
		await boardProbe.whenIdle();
		const {renderer, scene, camera} = boardProbe.three;
		const gl = renderer.getContext();
		boardProbe.updateShadows();
		renderer.render(scene, camera);
		const px = new Uint8Array(4);
		gl.readPixels(gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
		return [...px];
	});
	const before = await square();
	await upload(page, 'white', 'cap.glb', [{name: 'cap', size: [1, 2, 1]}]);
	expect(await square()).toEqual(before);
	expect(await page.evaluate(() => {
		const cap = boardProbe.pieces().find((p) => p.cap && p.white);
		let envMap = null;
		cap.model.traverse((o) => {if(o.isMesh){envMap = o.material.envMap;}});
		// metal in the model still has something to reflect, without lighting the whole scene
		return [boardProbe.three.scene.environment, envMap !== null];
	})).toEqual([null, true]);
});
