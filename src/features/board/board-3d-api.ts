// The 3D board as the game code drives it. board-3d.ts fills it in once three.js has loaded, so this module
// stays small and a player on the 2D board never downloads three.js.
import type {ParsedPTN}from '../../shared/ptn/ptn.ts';

export interface Board3DMoves {
	clear(): void;
	create(size: number, pieces?: number, capstones?: number): void;
	initEmpty(): void;
	showmove(no: number, override?: boolean): void;
	undo(): void;
	cancelMove(): void;
	flatscore(): [number, number];
	loadptn(parsed: ParsedPTN): void;
	loadtps(tps: string): void;
	serverPmove(file: string, rank: number, capOrWall?: 'C' | 'W', skipAnimation?: boolean): void;
	serverMmove(f1: string, r1: number, f2: string, r2: number, nums: number[], skipAnimation?: boolean): void;
}

export const board3D = {
	// set once board-3d.ts loads; called only while the 3D board is shown
	moves: null as unknown as Board3DMoves,
	// while a loaded game is laid out: no drawing until it is all placed
	dontanimate: false,
	// runs once the last move has landed; before the 3D board loads, at once
	whenAnimated(done: () => void){done();},
	generateCamera(){},
	// takes the 3D board's listeners off, before the other board starts
	removeListeners(){}
};
