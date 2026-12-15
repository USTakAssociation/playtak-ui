// Orbit controls with the r110 controls' feel, where r187 changed it.
import {OrbitControls}from 'three/addons/controls/OrbitControls.js';

// the internals overridden below, which three's types leave out
const base = OrbitControls.prototype as unknown as {_rotateLeft(this: OrbitControls, angle: number): void};

export class OrbitControlsR110 extends OrbitControls{
	// r110 scaled horizontal drags by width; r187 by height spins too fast on wide screens.
	_rotateLeft(angle: number): void{
		base._rotateLeft.call(this, angle * this.domElement!.clientHeight / this.domElement!.clientWidth);
	}
	// r110 zoomed one step per wheel event: a mouse notch (48px+) stays one step, trackpad events add up.
	// shortcut: 30px per step tuned on a Mac trackpad; raise to slow trackpads, lower to speed them up.
	_getZoomScale(delta: number): number{
		return Math.pow(0.95, this.zoomSpeed * Math.min(1, Math.abs(delta) / 30));
	}
}
