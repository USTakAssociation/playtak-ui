// Whether the narrow-screen header menu is open.
import {nextTick, ref}from 'vue';

declare function generateCamera(): void;

export const menuOpen = ref(false);

// closes on choosing an item or resizing; the board then refits to the header
export async function closeMenu(){
	if(!menuOpen.value){return;}
	menuOpen.value = false;
	await nextTick();
	generateCamera();
}
