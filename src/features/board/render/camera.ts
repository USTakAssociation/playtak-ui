// The camera, framed as board.js framed it: everything that can be on the table (the board, the reserves
// and a tall stack) fits the part of the window the side panels leave, seen from the direction the player
// last turned the view to. Perspective 0 is an orthographic view.
import {OrthographicCamera, PerspectiveCamera, Vector3, type Camera}from 'three';
import {OrbitControlsR110}from './controls.ts';
import type {Dimensions}from '../resources.ts';

export interface Frame {
	// the window, and how much of it the header, the side panels and padding cover, in CSS pixels
	width: number;
	height: number;
	cut: {top: number; left: number; right: number; bottom: number};
	pixelRatio: number;
	// the canvas's drawing buffer
	canvasWidth: number;
	canvasHeight: number;
	perspective: number;
	fixed: boolean;
	mobile: boolean;
}

function combineFrustumVectors(a: Vector3, b: Vector3): Vector3{
	const a2 = a.dot(a), b2 = b.dot(b), ab = a.dot(b);
	const a2b2 = a2 * b2;
	const div = a2b2 - ab * ab;
	const bmul = (a2b2 - a2 * ab) / div;
	const amul = (a2b2 - b2 * ab) / div;
	return a.clone().multiplyScalar(amul).addScaledVector(b, bmul);
}

const frustumProjection = (invcam: Vector3, fv: Vector3) => fv.dot(fv) / fv.dot(invcam);

// looking: the direction from the view's centre to the camera to keep, or none for the default
export function frameCamera(d: Dimensions, f: Frame, dom: HTMLElement, looking?: Vector3): {camera: PerspectiveCamera | OrthographicCamera; controls: OrbitControlsR110}{
	const {cut} = f;
	const pointlist: Vector3[] = [];
	const xsizea = d.size * d.square / 2 + d.border + d.reserveGap + d.pieceSize;
	const xsizeb = (d.size - 1) * d.square / 2 + d.pieceSize / 2;
	const yneg = d.squareHeight / 2;
	const yposa = 10 * d.pieceHeight - yneg;
	const yposb = 20 * d.pieceHeight + yneg;
	const zsizea = d.size * d.square / 2 + d.border;
	const zsizeb = xsizeb;
	for(let a = -1; a < 2; a += 2){
		for(let b = -1; b < 2; b += 2){
			pointlist.push(new Vector3(a * xsizea, -yneg, b * zsizea), new Vector3(a * xsizea, yposa, b * zsizea), new Vector3(a * xsizeb, yposb, b * zsizeb));
		}
	}
	const invcamdir = looking && !f.fixed ? looking.clone().normalize() : new Vector3(-4, 25, 25).normalize();
	const camdir = invcamdir.clone().negate();
	const up = new Vector3(0, 1, 0);
	const camleft = new Vector3().crossVectors(up, camdir).normalize();
	const camup = new Vector3().crossVectors(camdir, camleft).normalize();
	const camright = camleft.clone().negate();
	const camdown = camup.clone().negate();

	let camera: PerspectiveCamera | OrthographicCamera;
	let controls: OrbitControlsR110;
	if(f.perspective > 0){
		const pr = f.pixelRatio;
		const fw = pr * (f.width + Math.abs(cut.left - cut.right));
		const fh = pr * (f.height + Math.abs(cut.top - cut.bottom));
		const ox = pr * Math.max(0, cut.right - cut.left);
		const oy = pr * Math.max(0, cut.bottom - cut.top);
		const xv = pr * (f.width - cut.left - cut.right);
		const yv = pr * (f.height - cut.top - cut.bottom);
		const perspectiveheight = fh * f.perspective / (yv + xv) / 90;
		const perspectivewidth = perspectiveheight * fw / fh;
		const perspectiveangle = Math.atan(perspectiveheight) * 360 / Math.PI;
		const scaletop = perspectiveheight * yv / fh;
		const scaleleft = perspectivewidth * xv / fw;
		const fvtop = camup.clone().divideScalar(scaletop).add(invcamdir).normalize();
		const fvbottom = camdown.clone().divideScalar(scaletop).add(invcamdir).normalize();
		const fvleft = camleft.clone().divideScalar(scaleleft).add(invcamdir).normalize();
		const fvright = camright.clone().divideScalar(scaleleft).add(invcamdir).normalize();
		let maxleft = 0, maxright = 0, maxtop = 0, maxbottom = 0;
		for(const p of pointlist){
			maxleft = Math.max(maxleft, fvleft.dot(p));
			maxright = Math.max(maxright, fvright.dot(p));
			maxtop = Math.max(maxtop, fvtop.dot(p));
			maxbottom = Math.max(maxbottom, fvbottom.dot(p));
		}
		let camdist = 0;
		let camcenter = new Vector3(0, 0, 0);
		if(f.fixed){
			let lrcampos = combineFrustumVectors(fvleft.clone().multiplyScalar(maxleft), fvright.clone().multiplyScalar(maxright));
			let tbcampos = combineFrustumVectors(fvtop.clone().multiplyScalar(maxtop), fvbottom.clone().multiplyScalar(maxbottom));
			let lrlen = lrcampos.dot(invcamdir);
			let tblen = tbcampos.dot(invcamdir);
			if(lrlen < tblen){
				let addin = (maxleft + maxright) * (tblen / lrlen - 1) / 2;
				lrcampos = combineFrustumVectors(fvleft.clone().multiplyScalar(maxleft + addin), fvright.clone().multiplyScalar(maxright + addin));
				lrlen = lrcampos.dot(invcamdir);
				addin += (maxleft + maxright + addin * 2) * (tblen / lrlen - 1) / 2;
				lrcampos = combineFrustumVectors(fvleft.clone().multiplyScalar(maxleft + addin), fvright.clone().multiplyScalar(maxright + addin));
			}
			else{
				let addin = (maxtop + maxbottom) * (lrlen / tblen - 1) / 2;
				tbcampos = combineFrustumVectors(fvtop.clone().multiplyScalar(maxtop + addin), fvbottom.clone().multiplyScalar(maxbottom + addin));
				tblen = tbcampos.dot(invcamdir);
				addin += (maxtop + maxbottom + addin * 2) * (lrlen / tblen - 1) / 2;
				tbcampos = combineFrustumVectors(fvtop.clone().multiplyScalar(maxtop + addin), fvbottom.clone().multiplyScalar(maxbottom + addin));
			}
			camdist = lrcampos.dot(invcamdir);
			const camdiff = tbcampos.clone().sub(lrcampos);
			const finalcampos = lrcampos.clone().add(camup.clone().multiplyScalar(camdiff.dot(camup)));
			camcenter = finalcampos.clone().add(camdir.clone().multiplyScalar(finalcampos.dot(invcamdir)));
			camera = new PerspectiveCamera(perspectiveangle, f.canvasWidth / f.canvasHeight, Math.max(camdist - 800, 10), camdist + 800);
			camera.setViewOffset(fw, fh, ox, oy, f.canvasWidth, f.canvasHeight);
			camera.position.copy(finalcampos);
		}
		else{
			for(const [fv, max] of [[fvleft, maxleft], [fvright, maxright], [fvtop, maxtop], [fvbottom, maxbottom]] as const){
				camdist = Math.max(camdist, frustumProjection(invcamdir, fv.clone().multiplyScalar(max)));
			}
			camera = new PerspectiveCamera(perspectiveangle, f.canvasWidth / f.canvasHeight, Math.max(camdist / 5 - 800, 10), camdist * 3 + 800);
			camera.setViewOffset(fw, fh, ox, oy, f.canvasWidth, f.canvasHeight);
			camera.position.copy(invcamdir.clone().multiplyScalar(camdist));
		}
		controls = new OrbitControlsR110(camera, dom);
		controls.minDistance = camdist / 5;
		controls.maxDistance = camdist * 3;
		controls.target.copy(camcenter);
	}
	else{
		let maxleft = 0, maxright = 0, maxtop = 0, maxbottom = 0;
		for(const p of pointlist){
			const left = camleft.dot(p);
			maxleft = Math.max(maxleft, left);
			maxright = Math.min(maxright, left);
			const top = camup.dot(p);
			maxtop = Math.max(maxtop, top);
			maxbottom = Math.min(maxbottom, top);
		}
		const scalex = (maxleft - maxright) / (f.width - cut.left - cut.right);
		const scaley = (maxtop - maxbottom) / (f.height - cut.top - cut.bottom);
		const scale = Math.max(scalex, scaley);
		const xpadding = (f.width - cut.left - cut.right) * (1 - scalex / scale);
		const ypadding = (f.height - cut.top - cut.bottom) * (1 - scaley / scale);
		camera = new OrthographicCamera(
			-maxleft - (cut.left + xpadding / 2) * scale,
			-maxright + (cut.right + xpadding / 2) * scale,
			maxtop + (cut.top + ypadding / 2) * scale,
			maxbottom - (cut.bottom + ypadding / 2) * scale,
			2000,
			5000
		);
		camera.position.copy(invcamdir.clone().multiplyScalar(3500));
		controls = new OrbitControlsR110(camera, dom);
		controls.minZoom = 0.5;
		controls.maxZoom = 3;
		controls.target.set(0, 0, 0);
	}
	controls.enablePan = false;
	// keep the view above the table, short of straight down
	controls.minPolarAngle = 0.1;
	controls.maxPolarAngle = Math.PI / 2 - 0.05;
	if(f.mobile){controls.zoomSpeed = 0.5;}
	if(f.fixed){
		controls.enableRotate = false;
		controls.enableZoom = false;
	}
	return {camera, controls};
}

// the camera on the other side of the board, for the player who plays black
export function turnAround(camera: Camera, controls: OrbitControlsR110): void{
	camera.position.x = -camera.position.x;
	camera.position.z = -camera.position.z;
	controls.target.x = -controls.target.x;
	controls.target.z = -controls.target.z;
}
