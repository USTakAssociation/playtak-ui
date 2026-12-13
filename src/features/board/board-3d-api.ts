// The 3D board as the game code drives it. board-3d.ts fills it in once three.js has loaded, so this module
// stays small and a player on the 2D board never downloads three.js.
import type {ParsedPTN}from '../../shared/ptn/ptn.ts';
import type {Stone}from '../game/tak-game.ts';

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
	// a server move, by square name ("c3"); skipAnimation while the server replays a game's history
	serverPmove(square: string, stone: Stone, skipAnimation: boolean): void;
	serverMmove(from: string, to: string, drops: number[], skipAnimation: boolean): void;
}

export const board3D = {
	// set once board-3d.ts loads; called only while the 3D board is shown
	moves: null as unknown as Board3DMoves,
	// runs once the last move has landed; before the 3D board loads, at once
	whenAnimated(done: () => void){done();},
	generateCamera(){},
	// takes the 3D board's listeners off, before the other board starts
	removeListeners(){}
};
