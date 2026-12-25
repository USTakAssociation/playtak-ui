// The board in use, 2D (PTN Ninja, board-2d.ts) or 3D (board-3d.ts), as the game code drives it. The game
// store keeps the game; the board shows it and takes moves. boards.ts picks one; until then nothing shows.
import type {ParsedPTN}from '../../shared/ptn/ptn.ts';
import type {ServerEvent}from '../../shared/protocol/protocol.ts';

export type ServerMove = Extract<ServerEvent, {type: 'place' | 'spread'}>;
// the move list's buttons, for a board that steps itself
export type Step = 'FIRST' | 'LAST' | 'PREV' | 'NEXT';

export interface Board{
	// an empty board for the game store's rules
	init(): void;
	// a PTN onto a board already reset; the board notates its plies
	loadPTN(parsed: ParsedPTN, text: string): void;
	loadTPS(tps: string): void;
	// a server move, notated and counted; skipAnimation while the server replays a game's history
	serverMove(move: ServerMove, skipAnimation: boolean): void;
	// shows the game store's move_shown; step is the button that got there, if one did
	show(step?: Step): void;
	// the last ply off, once move_count and move_shown say so; keepView when move_shown is an earlier ply
	undo(keepView: boolean): void;
	// the final top flats, white then black, if the board counts them
	flatCount(): [number, number] | null;
	// the game store's clocks into a board that shows them
	syncClocks(): void;
	// refits beside the side panels
	resize(): void;
	// drops a move half made
	cancelMove(): void;
	// runs done once the last move has landed
	whenAnimated(done: () => void): void;
	// takes its listeners off, before the other board starts
	removeListeners(): void;
}

const none: Board = {
	init(){}, loadPTN(){}, loadTPS(){}, serverMove(){}, show(){}, undo(){}, flatCount: () => null,
	syncClocks(){}, resize(){}, cancelMove(){}, whenAnimated: (done) => done(), removeListeners(){}
};
let current = none;

export const board = (): Board => current;

export function useBoard(next: Board): void{
	current = next;
}
