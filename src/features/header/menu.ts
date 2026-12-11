// Whether the header's menu is open on a narrow screen, where it folds away behind a button.
import {nextTick, ref}from 'vue';

declare function generateCamera(): void;

export const menuOpen = ref(false);

// closed when an item is chosen and when the window changes size; the board then makes room for the
// header's height again, once it has changed
export async function closeMenu(){
	if(!menuOpen.value){return;}
	menuOpen.value = false;
	await nextTick();
	generateCamera();
}
