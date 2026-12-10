// What the settings drawer shows that is not a setting, and what it asks of the boards. The old scripts
// fill both in through the settings bridge until the boards move here.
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
	close(): void;
	// uploads take their file input, which they clear when the file will not do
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
	setBoardMode: nothing, close: nothing, uploadPieceTexture: nothing, deleteCustomPiece: nothing, uploadCustomPieces: nothing,
	removeCustomPieces: nothing, uploadOverlay: nothing, removeCustomOverlay: nothing, changePassword: nothing
};

export function connectBoard(actions: BoardActions){
	board = actions;
}

// a message in the page's alert bar; type is a Bootstrap alert color such as 'danger'
export function notify(type: string, message: string){
	(window.alert as unknown as (type: string, message: string) => void)(type, message);
}
