// Flattens geometry into triangles, so two ways of building a mesh can be compared.
const round = (n) => {
	const r = Math.round(n * 1e4) / 1e4;
	return Object.is(r, -0) ? 0 : r;
};

// Flatten any geometry into a sorted list of triangles (position, uv, normal per
// corner) so two implementations can be compared regardless of vertex order or
// indexing. Winding is preserved: each triangle is only rotated, never mirrored.
export function triangles(geometry){
	const g = geometry.index ? geometry.toNonIndexed() : geometry;
	const pos = g.attributes.position, uv = g.attributes.uv, nrm = g.attributes.normal;
	const out = [];
	for(let t = 0; t < pos.count; t += 3){
		const corners = [0, 1, 2].map((k) => {
			const i = t + k;
			return [
				[pos.getX(i), pos.getY(i), pos.getZ(i)].map(round).join(','),
				uv ? [uv.getX(i), uv.getY(i)].map(round).join(',') : '-',
				nrm ? [nrm.getX(i), nrm.getY(i), nrm.getZ(i)].map(round).join(',') : '-'
			].join(' | ');
		});
		let first = 0;
		for(let k = 1; k < 3; k++){if(corners[k] < corners[first]){first = k;}}
		out.push([0, 1, 2].map((k) => corners[(first + k) % 3]).join('  ->  '));
	}
	return out.sort();
}
