// Whether the narrow-screen header menu is open.
import {nextTick, ref}from 'vue';
import {board3D}from '../board/board-3d-api.ts';

export const menuOpen = ref(false);

// closes on choosing an item or resizing; the board then refits to the header
export async function closeMenu(){
	if(!menuOpen.value){return;}
	menuOpen.value = false;
	await nextTick();
	board3D.generateCamera();
}
