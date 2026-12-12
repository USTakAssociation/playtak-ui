// The side panels and settings drawer. Side panels show on wide windows and hide on narrow ones until
// chosen; the choice is kept separately for portrait and landscape.
import {defineStore}from 'pinia';
import {computed, ref, watch}from 'vue';
import {useSettingsStore}from '../settings/store.ts';
import {adjustBoardWidth}from '../game/play.ts';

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

	// the board makes room once the DOM shows the change
	watch(() => [notation.value, chat.value, settingsOpen.value, settings.values.chatWidth], () => adjustBoardWidth(), {flush: 'post'});

	return {notation, chat, settingsOpen};
});
