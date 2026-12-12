// Resources: data about the whole board rather than any one piece.
import type {Opening}from '../game/tak-game.ts';

// the game the board is set up for
export interface Setup {size: number; flats: number; caps: number; opening: Opening}

// sizes in scene units, and the settings that change where pieces go
export interface Dimensions {
	size: number;
	flats: number;
	caps: number;
	square: number;
	squareHeight: number;
	border: number;
	pieceSize: number;
	pieceHeight: number;
	// how high a picked up stone or stack rises
	lift: number;
	// from the board's edge to the reserves
	reserveGap: number;
	diagonalWalls: boolean;
	// black's reserves laid out as white's, mirrored, for a board that does not turn for black
	mirrorBlack: boolean;
}

// board.js's sizes
export const DIMENSIONS = {square: 90, squareHeight: 15, border: 30, pieceSize: 60, pieceHeight: 15, lift: 60, reserveGap: 50};

// a capstone grows with the piece size, to at most 70 tall
export const capRadius = (d: Dimensions) => d.pieceSize * 0.4;
export const capHeight = (d: Dimensions) => Math.min(d.pieceSize * 1.1, 70);
