// The layout system: every piece's target pose, from where it logically is. The old board.js moved
// pieces by hand (position.y += ...) in a score of places; here a place is only ever derived, so it
// cannot drift. Sizes and offsets are board.js's.
import {Quaternion, Vector3}from 'three';
import type {Entity}from './world.ts';
import type {Pose, Square}from './components.ts';
import {capHeight, capRadius, type Dimensions}from './resources.ts';
import type {BoardWorld}from './board-world.ts';

// half the board's width, border included
export const halfBoard = (d: Dimensions) => (d.size * d.square + d.border * 2) / 2;

// the centre of a square; a1 is at -x, +z
export function squareCentre(d: Dimensions, {file, rank}: Square): Vector3{
	const start = -((d.size - 1) * d.square) / 2;
	return new Vector3(start + file * d.square, 0, start + (d.size - 1 - rank) * d.square);
}

// the gap between reserve columns: as wide as a piece, closer when the columns would outgrow the board
function columnGap(d: Dimensions): number{
	const columns = Math.ceil(d.flats / 10 + d.caps);
	return Math.min((d.border * 2 + d.square * d.size - columns * d.pieceSize) / Math.max(columns - 1, 1), d.pieceSize);
}

type Kind = 'flat' | 'wall' | 'cap';
const kind = (w: BoardWorld, e: Entity): Kind => w.get(e, 'piece')!.cap ? 'cap' : w.isWall(e) ? 'wall' : 'flat';
const halfHeight = (d: Dimensions, k: Kind) => k === 'cap' ? capHeight(d) / 2 : k === 'wall' ? d.pieceSize / 2 : d.pieceHeight / 2;
// the height of a piece's centre at a level of a stack on the board
function stackY(d: Dimensions, k: Kind, level: number): number{
	if(k === 'flat'){return d.squareHeight + level * d.pieceHeight;}
	return d.squareHeight / 2 + halfHeight(d, k) + level * d.pieceHeight;
}

function wallTurn(white: boolean, diagonal: boolean): Quaternion{
	const q = new Quaternion();
	// black walls are turned a quarter first, then stood up, then turned to the diagonal
	if(!white){q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));}
	q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2));
	if(diagonal){q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 4));}
	return q;
}

function reservePosition(w: BoardWorld, e: Entity): Vector3{
	const d = w.dims;
	const {cap} = w.get(e, 'piece')!;
	const {white, column, level} = w.get(e, 'home')!;
	const edge = halfBoard(d);
	const lift = w.has(e, 'lifted') ? d.lift : 0;
	if(cap){
		const r = capRadius(d);
		const along = r + column * (columnGap(d) + r * 2);
		const x = edge + r + d.reserveGap;
		const z = white || d.mirrorBlack ? -edge + along : edge - along;
		return new Vector3(white ? x : -x, capHeight(d) / 2 - d.squareHeight / 2 + lift, z);
	}
	const along = d.pieceSize / 2 + column * (columnGap(d) + d.pieceSize);
	const x = edge + d.reserveGap + d.pieceSize / 2;
	const z = white || d.mirrorBlack ? edge - along : -edge + along;
	const y = level * d.pieceHeight + halfHeight(d, kind(w, e)) - d.squareHeight / 2;
	return new Vector3(white ? x : -x, y + lift, z);
}

function handPosition(w: BoardWorld, e: Entity): Vector3{
	const d = w.dims;
	const over = w.get(e, 'hand')!;
	const stack = w.stack(over);
	const top = stack.at(-1);
	const surface = top === undefined ? d.squareHeight / 2 : stackY(d, kind(w, top), stack.length - 1) + halfHeight(d, kind(w, top));
	// the carried stones keep their spacing from the stack they came from
	const bottom = w.hand()[0];
	const y = surface + d.lift + halfHeight(d, kind(w, bottom)) + stackY(d, kind(w, e), over.order) - stackY(d, kind(w, bottom), 0);
	return squareCentre(d, over).setY(y);
}

export function poseOf(w: BoardWorld, e: Entity): Pose{
	const {color} = w.get(e, 'piece')!;
	const quaternion = kind(w, e) === 'wall' ? wallTurn(color === 'white', w.dims.diagonalWalls) : new Quaternion();
	const on = w.get(e, 'on');
	let position: Vector3;
	if(on){position = squareCentre(w.dims, on).setY(stackY(w.dims, kind(w, e), on.level));}
	else if(w.has(e, 'hand')){position = handPosition(w, e);}
	else{position = reservePosition(w, e);}
	return {position, quaternion};
}

export function layoutSystem(w: BoardWorld): void{
	for(const e of w.pieces()){w.set(e, 'target', poseOf(w, e));}
}
