/**
 * Geometry snapshots for the hand-built meshes in board.js.
 *
 * piecegeometry and capgeometry remap texture coordinates so each face shows
 * the right part of a piece texture sheet, and constructBurredBox builds the
 * table by hand. All three use THREE.Geometry/Face3/faceVertexUvs, which newer
 * three.js removed. The snapshots were recorded on three.js r110; a rewrite
 * must produce the same triangles, texture coordinates and normals.
 */

import {describe, it, expect}from 'vitest';
import {loadGeometry, triangles}from './helpers/board-geometry.js';

describe.each([
	['single texture sheet', false],
	['multi-file textures', true]
])('pieces with %s', (_, multiFile) => {
	const geo = loadGeometry({multiFile});

	it('flat stone', () => {
		expect(triangles(geo.piecegeometry('white'))).toMatchSnapshot();
	});

	it('capstone', () => {
		expect(triangles(geo.capgeometry('white'))).toMatchSnapshot();
	});

	it('black uses the same geometry as white', () => {
		expect(triangles(geo.piecegeometry('black'))).toEqual(triangles(geo.piecegeometry('white')));
		expect(triangles(geo.capgeometry('black'))).toEqual(triangles(geo.capgeometry('white')));
	});
});

describe('constructBurredBox', () => {
	const {constructBurredBox} = loadGeometry({multiFile: false});

	it('table', () => {
		expect(triangles(constructBurredBox(800, 40, 600, 5, 5, 5))).toMatchSnapshot();
	});

	it('is centred on the origin', () => {
		const g = constructBurredBox(800, 40, 600, 5, 5, 5);
		g.computeBoundingBox();
		expect(g.boundingBox.min.toArray()).toEqual([-400, -20, -300]);
		expect(g.boundingBox.max.toArray()).toEqual([400, 20, 300]);
	});
});

// shortcut: compares against board.js while both exist; when board.js goes, point the snapshots above at render/geometry.ts
describe('the ECS board builds the same shapes', async() => {
	const {pieceGeometry, capGeometry, burredBox} = await import('../../src/features/board/render/geometry.ts');
	for(const multiFile of [false, true]){
		const geo = loadGeometry({multiFile, pieceSize: 70});
		it(`pieces and caps${multiFile ? ', multi-file' : ''}`, () => {
			expect(triangles(pieceGeometry(70, 15, multiFile))).toEqual(triangles(geo.piecegeometry('white')));
			expect(triangles(capGeometry(70 * 0.4, Math.min(70 * 1.1, 70), multiFile))).toEqual(triangles(geo.capgeometry('white')));
		});
	}
	it('the table', () => {
		const {constructBurredBox} = loadGeometry({multiFile: false});
		expect(triangles(burredBox(1280, 50, 920, 5, 5, 5))).toEqual(triangles(constructBurredBox(1280, 50, 920, 5, 5, 5)));
	});
});
