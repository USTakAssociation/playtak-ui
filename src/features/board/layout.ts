// Where every piece goes, worked out from where it logically is: in its reserve slot, on a square, or
// carried over one. The old board.js moved pieces by hand (position.y += ...) in a score of places;
// here a piece's place is only ever derived, so it cannot drift. Sizes and offsets are board.js's.
import {Quaternion, Vector3}from 'three';
import type {Color}from '../game/tak-game.ts';
import type {Entity, World}from './world.ts';

export interface Square {file: number; rank: number}
export interface Pose {position: Vector3; quaternion: Quaternion}

export interface Components {
	piece: {color: Color; cap: boolean; num: number};
	// its reserve slot; white: on white's side of the board, which the first stones swap
	home: {white: boolean; column: number; level: number};
	wall: true;
	on: Square & {level: number};
	// carried over a square, order 0 at the bottom of the carried stack
	hand: Square & {order: number};
	// a reserve stone picked up to place
	lifted: true;
	// hidden while a right click shows one stack alone
	hidden: true;
	// where layout puts it, and where it is drawn (animation moves pose towards target)
	target: Pose;
	pose: Pose;
}
export type BoardWorld = World<Components>;

export interface Dimensions {
	size: number;
	flats: number;
	caps: number;
	square: number;
	squareHeight: number;
	border: number;
	pieceSize: number;
	pieceHeight: number;
	capHeight: number;
	capRadius: number;
	// how high a picked up stone or stack rises
	lift: number;
	// from the board's edge to the reserves
	reserveGap: number;
	diagonalWalls: boolean;
	// black's reserves laid out as white's, mirrored, for a board that does not turn for black
	mirrorBlack: boolean;
}

export const DIMENSIONS = {square: 90, squareHeight: 15, border: 30, pieceSize: 60, pieceHeight: 15, capHeight: 70, capRadius: 30, lift: 60, reserveGap: 50};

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
const kind = (w: BoardWorld, e: Entity): Kind => w.get(e, 'piece')!.cap ? 'cap' : w.has(e, 'wall') ? 'wall' : 'flat';
const halfHeight = (d: Dimensions, k: Kind) => k === 'cap' ? d.capHeight / 2 : k === 'wall' ? d.pieceSize / 2 : d.pieceHeight / 2;
// the height of a piece's centre at a level of a stack on the board
function stackY(d: Dimensions, k: Kind, level: number): number{
	if(k === 'flat'){return d.squareHeight + level * d.pieceHeight;}
	return d.squareHeight / 2 + halfHeight(d, k) + level * d.pieceHeight;
}

// the stack on a square, bottom first
export function stackAt(w: BoardWorld, {file, rank}: Square): Entity[]{
	return w.query('on').filter((e) => {
		const on = w.get(e, 'on')!;
		return on.file === file && on.rank === rank;
	}).sort((a, b) => w.get(a, 'on')!.level - w.get(b, 'on')!.level);
}

// the stones carried, bottom first
export function hand(w: BoardWorld): Entity[]{
	return w.query('hand').sort((a, b) => w.get(a, 'hand')!.order - w.get(b, 'hand')!.order);
}

function wallTurn(white: boolean, diagonal: boolean): Quaternion{
	const q = new Quaternion();
	// black walls are turned a quarter first, then stood up, then turned to the diagonal
	if(!white){q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));}
	q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2));
	if(diagonal){q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 4));}
	return q;
}

function reservePosition(w: BoardWorld, e: Entity, d: Dimensions): Vector3{
	const {cap} = w.get(e, 'piece')!;
	const {white, column, level} = w.get(e, 'home')!;
	const edge = halfBoard(d);
	const lift = w.has(e, 'lifted') ? d.lift : 0;
	if(cap){
		const along = d.capRadius + column * (columnGap(d) + d.capRadius * 2);
		const x = edge + d.capRadius + d.reserveGap;
		const z = white || d.mirrorBlack ? -edge + along : edge - along;
		return new Vector3(white ? x : -x, d.capHeight / 2 - d.squareHeight / 2 + lift, z);
	}
	const along = d.pieceSize / 2 + column * (columnGap(d) + d.pieceSize);
	const x = edge + d.reserveGap + d.pieceSize / 2;
	const z = white || d.mirrorBlack ? edge - along : -edge + along;
	const y = level * d.pieceHeight + halfHeight(d, kind(w, e)) - d.squareHeight / 2;
	return new Vector3(white ? x : -x, y + lift, z);
}

function handPosition(w: BoardWorld, e: Entity, d: Dimensions): Vector3{
	const over = w.get(e, 'hand')!;
	const carried = hand(w);
	const stack = stackAt(w, over);
	const top = stack.at(-1);
	const surface = top === undefined ? d.squareHeight / 2 : stackY(d, kind(w, top), stack.length - 1) + halfHeight(d, kind(w, top));
	// the carried stones keep their spacing from the stack they came from
	const bottom = carried[0];
	const y = surface + d.lift + halfHeight(d, kind(w, bottom)) + stackY(d, kind(w, e), over.order) - stackY(d, kind(w, bottom), 0);
	return squareCentre(d, over).setY(y);
}

export function poseOf(w: BoardWorld, e: Entity, d: Dimensions): Pose{
	const {color} = w.get(e, 'piece')!;
	const quaternion = kind(w, e) === 'wall' ? wallTurn(color === 'white', d.diagonalWalls) : new Quaternion();
	const on = w.get(e, 'on');
	let position: Vector3;
	if(on){position = squareCentre(d, on).setY(stackY(d, kind(w, e), on.level));}
	else if(w.has(e, 'hand')){position = handPosition(w, e, d);}
	else{position = reservePosition(w, e, d);}
	return {position, quaternion};
}

// Layout: every piece's target from where it is
export function layout(w: BoardWorld, d: Dimensions): void{
	for(const e of w.query('piece')){w.set(e, 'target', poseOf(w, e, d));}
}
