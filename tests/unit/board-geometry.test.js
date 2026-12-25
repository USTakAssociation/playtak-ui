/**
 * Geometry snapshots for the 3D board's hand-built meshes (src/features/board/render/geometry.ts).
 *
 * pieceGeometry and capGeometry remap texture coordinates so each face shows the right part of a piece
 * texture sheet, and burredBox builds the table by hand. The snapshots were recorded from the old
 * board.js on three.js r110, so these must keep producing the same triangles, texture coordinates and normals.
 */

import {describe, it, expect}from 'vitest';
import {triangles}from './helpers/board-geometry.js';
import {burredBox, capGeometry, pieceGeometry}from '../../src/features/board/render/geometry.ts';

// the default piece size: 60, and a capstone 24 wide and 66 tall
describe.each([
	['single texture sheet', false],
	['multi-file textures', true]
])('pieces with %s', (_, multiFile) => {
	it('flat stone', () => {
		expect(triangles(pieceGeometry(60, 15, multiFile))).toMatchSnapshot();
	});

	it('capstone', () => {
		expect(triangles(capGeometry(24, 66, multiFile))).toMatchSnapshot();
	});
});

// named for board.js's constructBurredBox, whose snapshot this still is
describe('constructBurredBox', () => {
	it('table', () => {
		expect(triangles(burredBox(800, 40, 600, 5, 5, 5))).toMatchSnapshot();
	});

	it('is centred on the origin', () => {
		const g = burredBox(800, 40, 600, 5, 5, 5);
		g.computeBoundingBox();
		expect(g.boundingBox.min.toArray()).toEqual([-400, -20, -300]);
		expect(g.boundingBox.max.toArray()).toEqual([400, 20, 300]);
	});
});
