// The hand-built shapes of the 3D board, as board.js built them: a flat stone and a capstone mapped onto
// their texture sheet, and the table's box with bevelled edges. tests/unit/board-geometry.test.js pins
// their triangles, texture coordinates and normals.
import {BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Vector2, Vector3}from 'three';

// A flat stone. A single texture sheet holds every face; a multi-file style has a sheet per kind of piece.
export function pieceGeometry(size: number, height: number, multiFile: boolean): BoxGeometry{
	const geometry = new BoxGeometry(size, height, size);
	if(!multiFile){
		// map each face onto the flat stone's area of the texture sheet
		const uv = geometry.attributes.uv;
		for(let i = 0; i < uv.count; i++){
			// BoxGeometry has 4 vertices per face in order +x,-x,+y,-y,+z,-z; 8-15 are top and bottom
			const topOrBottom = i >= 8 && i < 16;
			const x = uv.getX(i) === 0 ? 9 / 16 : 15 / 16;
			const y = topOrBottom
				? (uv.getY(i) === 0 ? 1 / 32 : 13 / 32)
				: (uv.getY(i) === 0 ? 29 / 64 : 35 / 64);
			uv.setXY(i, x, y);
		}
	}
	return geometry;
}

export function capGeometry(radius: number, height: number, multiFile: boolean): CylinderGeometry{
	const geometry = new CylinderGeometry(radius, radius, height, 30);
	const uv = geometry.attributes.uv;
	// CylinderGeometry lists the side vertices first: (radialSegments + 1) * (heightSegments + 1); the cap vertices follow
	const sideVertices = (30 + 1) * (1 + 1);
	for(let i = 0; i < uv.count; i++){
		const x = uv.getX(i), y = uv.getY(i);
		if(i < sideVertices){
			// single sheet: the side wraps onto the left half, rotated
			if(!multiFile){uv.setXY(i, 0.5 * y, 1 - x);}
		}
		else if(multiFile){
			uv.setXY(i, (x - 0.5) * 0.25 + 0.5, (y - 0.5) * 0.5 + 0.5);
		}
		else{
			uv.setXY(i, (x - 0.5) * 0.375 + 0.75, (y - 0.5) * 0.375 + 0.78125);
		}
	}
	return geometry;
}

// A box with bevelled edges and corners, its texture stretched over the top and wrapped down the sides
export function burredBox(width: number, height: number, depth: number, burringDepth: number, burringHeight: number, burringVertical: number): BufferGeometry{
	const relBurWidth = burringDepth / width;
	const relativeSideHeight = (height - burringHeight * 2) / width;
	const v2 = (x: number, y: number) => new Vector2(x, y);
	const texArea = [v2(relBurWidth, relBurWidth), v2(1 - relBurWidth, relBurWidth), v2(1 - relBurWidth, 1 - relBurWidth), v2(relBurWidth, 1 - relBurWidth)];
	const texSide = [v2(0, 1 - relativeSideHeight), v2(1, 1 - relativeSideHeight), v2(1, 1), v2(0, 1)];
	const texTop = [v2(relBurWidth, 1 - relBurWidth), v2(1 - relBurWidth, 1 - relBurWidth), v2(1, 1), v2(0, 1)];
	const texBottom = [v2(1 - relBurWidth, relBurWidth), v2(relBurWidth, relBurWidth), v2(0, 0), v2(1, 0)];
	const texLeft = [v2(relBurWidth, relBurWidth), v2(relBurWidth, 1 - relBurWidth), v2(0, 1), v2(0, 0)];
	const texRight = [v2(1 - relBurWidth, 1 - relBurWidth), v2(1 - relBurWidth, relBurWidth), v2(1, 0), v2(1, 1)];

	const b = burringDepth, h = burringHeight, v = burringVertical;
	const vertices = [
		// top 0-3
		[b, height, b], [width - b, height, b], [width - b, height, depth - b], [b, height, depth - b],
		// bottom 4-7
		[width - b, 0, b], [b, 0, b], [b, 0, depth - b], [width - b, 0, depth - b],
		// front 8-11
		[v, h, 0], [width - v, h, 0], [width - v, height - h, 0], [v, height - h, 0],
		// back 12-15
		[width - v, h, depth], [v, h, depth], [v, height - h, depth], [width - v, height - h, depth],
		// left 16-19
		[0, h, depth - v], [0, h, v], [0, height - h, v], [0, height - h, depth - v],
		// right 20-23
		[width, h, v], [width, h, depth - v], [width, height - h, depth - v], [width, height - h, v]
	].map(([x, y, z]) => new Vector3(x, y, z));

	const faces: number[][] = [];
	const faceUvs: Vector2[][] = [];
	// the six areas
	for(let i = 0; i < 6; ++i){faces.push([i * 4 + 2, i * 4 + 1, i * 4 + 3], [i * 4 + 1, i * 4 + 0, i * 4 + 3]);}
	for(let i = 0; i < 6; ++i){
		const t = i < 2 ? texArea : texSide;
		faceUvs[i * 2] = [t[2], t[1], t[3]];
		faceUvs[i * 2 + 1] = [t[1], t[0], t[3]];
	}
	// the edges: top, bottom, around
	faces.push(
		[11, 0, 10], [0, 1, 10], [15, 2, 14], [2, 3, 14], [19, 3, 18], [3, 0, 18], [23, 1, 22], [1, 2, 22],
		[9, 4, 8], [4, 5, 8], [13, 6, 12], [6, 7, 12], [21, 7, 20], [7, 4, 20], [17, 5, 16], [5, 6, 16],
		[18, 11, 17], [11, 8, 17], [10, 23, 9], [23, 20, 9], [22, 15, 21], [15, 12, 21], [14, 19, 13], [19, 16, 13]
	);
	const edge = (start: number, t: Vector2[][]) => t.forEach((side, i) => {
		faceUvs[start + i * 2] = [side[2], side[1], side[3]];
		faceUvs[start + i * 2 + 1] = [side[1], side[0], side[3]];
	});
	edge(12, [texBottom, texTop, texLeft, texRight]);
	edge(20, [texBottom, texTop, texLeft, texRight]);
	for(let i = 0; i < 4; ++i){
		faceUvs[28 + i * 2] = [texSide[3], texSide[3], texSide[0]];
		faceUvs[28 + i * 2 + 1] = [texSide[3], texSide[0], texSide[0]];
	}
	// the corners: top, bottom
	faces.push([18, 0, 11], [10, 1, 23], [22, 2, 15], [14, 3, 19], [8, 5, 17], [20, 4, 9], [12, 7, 21], [16, 6, 13]);
	for(let i = 0; i < 2; ++i){
		faceUvs[36 + i * 4] = [texLeft[3], texLeft[0], texLeft[3]];
		faceUvs[37 + i * 4] = [texBottom[3], texBottom[0], texBottom[3]];
		faceUvs[38 + i * 4] = [texRight[3], texRight[0], texRight[3]];
		faceUvs[39 + i * 4] = [texTop[3], texTop[0], texTop[3]];
	}

	const positions: number[] = [];
	const uvs: number[] = [];
	faces.forEach((f, i) => f.forEach((vi, k) => {
		positions.push(vertices[vi].x, vertices[vi].y, vertices[vi].z);
		uvs.push(faceUvs[i][k].x, faceUvs[i][k].y);
	}));
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
	// no shared vertices, so this gives flat per-face normals
	geometry.computeVertexNormals();
	geometry.center();
	return geometry;
}
