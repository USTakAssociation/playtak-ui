// What the settings drawer shows that isn't a setting, and what it asks of the boards.
import {reactive}from 'vue';

export type Color = 'white' | 'black';

export const drawer = reactive({
	boardMode: '3d' as '2d' | '3d',
	// the name of each color's uploaded 3D pieces file, or null
	customPiecesFiles: {white: null, black: null} as Record<Color, string | null>,
	// an uploaded overlay is on the board
	customOverlay: Boolean(localStorage.getItem('boardOverlay'))
});

export interface BoardActions{
	setBoardMode(mode: '2d' | '3d'): void;
	// uploads clear their file input when the file won't do
	uploadPieceTexture(input: HTMLInputElement): void;
	deleteCustomPiece(id: string): void;
	uploadCustomPieces(color: Color, input: HTMLInputElement): void;
	removeCustomPieces(color: Color): void;
	uploadOverlay(input: HTMLInputElement): void;
	removeCustomOverlay(): void;
	changePassword(current: string, next: string, retyped: string): void;
}

const nothing = () => undefined;
export let board: BoardActions = {
	setBoardMode: nothing, uploadPieceTexture: nothing, deleteCustomPiece: nothing, uploadCustomPieces: nothing,
	removeCustomPieces: nothing, uploadOverlay: nothing, removeCustomOverlay: nothing, changePassword: nothing
};

export function connectBoard(actions: BoardActions){
	board = actions;
}
