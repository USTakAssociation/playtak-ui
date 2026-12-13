// What the settings drawer shows that isn't a setting; its board actions are in features/board/boards.ts.
import {reactive}from 'vue';

export type Color = 'white' | 'black';

export const drawer = reactive({
	boardMode: '3d' as '2d' | '3d',
	// the name of each color's uploaded 3D pieces file, or null
	customPiecesFiles: {white: null, black: null} as Record<Color, string | null>,
	// an uploaded overlay is on the board
	customOverlay: Boolean(localStorage.getItem('boardOverlay'))
});
