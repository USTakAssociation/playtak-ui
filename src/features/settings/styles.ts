// The looks the board can take: piece and square styles, overlays and PTN Ninja's themes. The settings
// drawer lists them; the 3D board draws them (src/features/board/render/materials.ts).
import {reactive}from 'vue';

// file: the start of its images' names, one image per board size (file_5.webp for 5x5), each the part of the
// overlay that board size shows (OVERLAY_MAP in src/features/board/render/board-scene.ts); an uploaded overlay is all sizes in one image
export interface Overlay{id: string; name: string; file: string; border: string; text: string; order: number}
export interface SquareStyle{id: string; name: string; file: string; order: number; transparent?: boolean}
export interface PieceStyle{
	id: string;
	name: string;
	// several files: separate textures for flats and caps
	multi_file: boolean;
	// the texture is a whole sheet, so its preview shows one corner of it
	fix_position: boolean;
	file?: string;
	order?: number;
	// an uploaded texture, saved under its id; image is its data URL
	custom?: boolean;
	image?: string;
}

export const overlaysMap: Record<string, Overlay> = {
	aaron: {id: 'aaron', name: 'Aaron', file: 'board_overlay_aaron_181a19', border: '#181a19', text: '#888888', order: 1},
	devi: {id: 'devi', name: 'Devi', file: 'board_overlay_devi_intersections_271a18', border: '#271a18', text: '#58332c', order: 2},
	nok: {id: 'nok', name: 'Nok', file: 'board_overlay_nok', border: '#692106', text: '#dec087', order: 3}
};

export const boardDefaults = {
	overlay: 'aaron',
	whiteSquares: 'sand-velvet-diamonds',
	blackSquares: 'sand-velvet-diamonds',
	whitePieces: 'white_archvenison',
	blackPieces: 'black_archvenison',
	whiteCaps: 'white_archvenison',
	blackCaps: 'black_archvenison',
	backgroundColor: '#453a3a',
	// derived from the overlay
	get borderColor(){return overlaysMap[this.overlay]?.border || '#181a19';},
	get letterColor(){return overlaysMap[this.overlay]?.text || '#888888';}
};

export const squaresMap: Record<string, SquareStyle> = {
	'sand-velvet': {id: 'sand-velvet', name: 'Velvet Sand', file: 'white_sand-velvet', order: 1},
	'sand-velvet-diamonds': {id: 'sand-velvet-diamonds', name: 'Velvet Sand Diamonds', file: 'white_sand-velvet-diamonds', order: 2},
	'sand-velvet-diamonds2': {id: 'sand-velvet-diamonds2', name: 'Velvet Sand Cross', file: 'white_sand-velvet-diamonds2', order: 3},
	white_ornate: {id: 'white_ornate', name: 'Ornate Light', file: 'white_ornate', order: 4},
	black_ornate: {id: 'black_ornate', name: 'Ornate Dark', file: 'black_ornate', order: 5},
	'white-velvet': {id: 'white-velvet', name: 'White Velvet', file: 'white_white-velvet', order: 6},
	'blue-velvet': {id: 'blue-velvet', name: 'Blue Velvet', file: 'black_blue-velvet', order: 7},
	'black-simple': {id: 'black-simple', name: 'Orange Simple', file: 'black_simple', order: 8},
	'white-simple': {id: 'white-simple', name: 'White Simple', file: 'white_simple', order: 9},
	none: {id: 'none', name: 'None', file: 'white_none', transparent: true, order: 10}
};

// reactive: an uploaded texture added here shows in the drawer's menus
export const piecesMap: Record<string, PieceStyle> = reactive({
	white_regal: {id: 'white_regal', name: 'Regal by Gruppler', multi_file: false, fix_position: true, file: 'white_regal', order: 1},
	black_regal: {id: 'black_regal', name: 'Regal by Gruppler', multi_file: false, fix_position: true, file: 'black_regal', order: 2},
	white_bloom: {id: 'white_bloom', name: 'Bloom by Gruppler', multi_file: false, fix_position: true, file: 'white_bloom', order: 3},
	black_bloom: {id: 'black_bloom', name: 'Bloom by Gruppler', multi_file: false, fix_position: true, file: 'black_bloom', order: 4},
	white_archvenison: {id: 'white_archvenison', name: 'White by Archvenison', multi_file: false, fix_position: true, file: 'white_archvenison', order: 5},
	black_archvenison: {id: 'black_archvenison', name: 'Black by Archvenison', multi_file: false, fix_position: true, file: 'black_archvenison', order: 6},
	white_blight: {id: 'white_blight', name: 'White by Blight', multi_file: false, fix_position: true, file: 'white_blight', order: 6},
	black_blight: {id: 'black_blight', name: 'Black by Blight', multi_file: false, fix_position: true, file: 'black_blight', order: 7},
	blossom_Levi_Huillet: {id: 'blossom_Levi_Huillet', name: 'Blossom by Levi', multi_file: false, fix_position: true, file: 'blossom_Levi_Huillet', order: 7},
	hummingbird_Levi_Huillet: {id: 'hummingbird_Levi_Huillet', name: 'Hummingbird by Levi', multi_file: false, fix_position: true, file: 'hummingbird_Levi_Huillet', order: 7},
	stained_glass_venat: {id: 'stained_glass_venat', name: 'Stained Glass by Venat', multi_file: false, fix_position: true, file: 'stained_glass_venat', order: 8},
	red_marble: {id: 'red_marble', name: 'Red Marble', multi_file: false, fix_position: true, file: 'red_marble', order: 9},
	white_simple: {id: 'white_simple', name: 'Sand', multi_file: true, fix_position: false, file: 'white_simple_pieces', order: 10},
	black_simple: {id: 'black_simple', name: 'Mud', multi_file: true, fix_position: false, file: 'black_simple_pieces', order: 11},
	white_coral: {id: 'white_coral', name: 'White Coral', multi_file: true, fix_position: false, file: 'white_coral_pieces', order: 12},
	black_pietersite: {id: 'black_pietersite', name: 'Black Pietersite', multi_file: true, fix_position: false, file: 'black_pietersite_pieces', order: 13},
	white_marble: {id: 'white_marble', name: 'White Marble', multi_file: false, fix_position: true, file: 'white_marble', order: 14},
	black_marble: {id: 'black_marble', name: 'Black Marble', multi_file: false, fix_position: true, file: 'black_marble', order: 15}
});

// PTN Ninja's built-in themes
export const ninjaThemes = [
	{id: 'aaron', name: 'Aaron'}, {id: 'aer', name: 'Aer'}, {id: 'aether', name: 'Aether'}, {id: 'aqua', name: 'Aqua'},
	{id: 'atlas', name: 'Atlas'}, {id: 'backlit', name: 'Backlit'}, {id: 'bubbletron', name: 'BubbleTron'},
	{id: 'classic', name: 'Classic'}, {id: 'discord', name: 'Discord'}, {id: 'essence', name: 'Essence'},
	{id: 'fresh', name: 'Fresh'}, {id: 'ignis', name: 'Ignis'}, {id: 'luna', name: 'Luna'}, {id: 'paper', name: 'Paper'},
	{id: 'retro', name: 'Retro'}, {id: 'stealth', name: 'Stealth'}, {id: 'terra', name: 'Terra'}, {id: 'zen', name: 'Zen'}
];
export const DEFAULT_NINJA_THEME = 'aaron';

// the board's background when none is chosen
export function themeBackground(dark: boolean){
	return dark ? boardDefaults.backgroundColor : '#dddddd';
}

export function isMobileUserAgent(){
	const ua = navigator.userAgent.toLowerCase();
	return ['android', 'iphone', 'ipod', 'ipad'].some((device) => ua.includes(device));
}

// The piece styles offered for one color: the built-in ones in order, without the other color's,
// then the uploads in the order they were added.
export function pieceStylesFor(color: 'white' | 'black'){
	const other = color === 'white' ? 'black' : 'white';
	const all = Object.values(piecesMap);
	const builtIn = all.filter((p) => !p.custom && !p.id.toLowerCase().includes(other)).sort((a, b) => a.order! - b.order!);
	return [...builtIn, ...all.filter((p) => p.custom)];
}
