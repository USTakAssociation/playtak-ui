// The panels beside the board: the game panel on the left, chat on the right, and the settings drawer.
// The two side panels show on a wide window and hide on a narrow one until chosen; the choice is kept,
// apart for a portrait and a landscape screen.
import {defineStore}from 'pinia';
import {computed, ref}from 'vue';
import {useSettingsStore}from '../settings/store.ts';

const NARROW = 600;
type Shown = 'notationShownWide' | 'notationShownTall' | 'chatShownWide' | 'chatShownTall';

export const usePanelsStore = defineStore('panels', () => {
	const settings = useSettingsStore();
	const width = ref(innerWidth);
	const vertical = ref(screen.width < screen.height);
	addEventListener('resize', () => {
		width.value = innerWidth;
		vertical.value = screen.width < screen.height;
	});

	const shown = (wide: Shown, tall: Shown) => computed({
		get: () => settings.values[vertical.value ? tall : wide] ?? width.value >= NARROW,
		set(value: boolean){settings.values[vertical.value ? tall : wide] = value;}
	});
	const notation = shown('notationShownWide', 'notationShownTall');
	const chat = shown('chatShownWide', 'chatShownTall');
	const settingsOpen = ref(false);

	return {notation, chat, settingsOpen};
});
