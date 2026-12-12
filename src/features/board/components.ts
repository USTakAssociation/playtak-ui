// The components a piece can have. A piece's place is only ever where it logically is (a reserve slot,
// a square, or carried over one); the layout system works out where that is in 3D.
import type {Quaternion, Vector3}from 'three';
import type {Color}from '../game/tak-game.ts';

export interface Square {file: number; rank: number}
export interface Pose {position: Vector3; quaternion: Quaternion}

export interface Components {
	piece: {color: Color; cap: boolean; num: number};
	// its reserve slot; white: on white's side of the board, where the first stones swap to
	home: {white: boolean; column: number; level: number};
	wall: true;
	on: Square & {level: number};
	// carried over a square, order 0 at the bottom of the carried stack
	hand: Square & {order: number};
	// a reserve stone picked up to place
	lifted: true;
	// hidden while a right click shows one stack alone
	hidden: true;
	// where the layout system puts it, and where it is drawn: the animation system moves pose towards target
	target: Pose;
	pose: Pose;
}

export const squareName = ({file, rank}: Square) => String.fromCharCode(97 + file) + (rank + 1);
export const parseSquare = (name: string): Square => ({file: name.toLowerCase().charCodeAt(0) - 97, rank: Number(name.slice(1)) - 1});
export const sameSquare = (a: Square | null | undefined, b: Square | null | undefined) => !!a && !!b && a.file === b.file && a.rank === b.rank;
