// What the settings do to the page itself, from the start and as they change: the dark theme and the
// sounds. The boards' settings are still the old scripts' (public/js/settings.js).
import type {Pinia}from 'pinia';
import {watch}from 'vue';
import {useSettingsStore}from './store.ts';
import type {Settings}from './schema.ts';

const SOUNDS = ['move-sound', 'chime-sound', 'hurry-sound'];

// not chosen: the system's
export function isDark(theme: Settings['theme']){
	return (theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
}

export function installPageSettings(pinia: Pinia){
	const {values} = useSettingsStore(pinia);
	// sync: the board's background, which follows the theme, reads the class as the theme changes
	watch(() => values.theme, (theme) => {
		document.body.classList.toggle('dark-theme', isDark(theme));
	}, {immediate: true, flush: 'sync'});
	watch(() => values.sound, (on) => {
		for(const id of SOUNDS){(document.getElementById(id) as HTMLAudioElement).muted = !on;}
	}, {immediate: true, flush: 'sync'});
}

// sound on, and the move sound to say so
export function soundOn(){
	useSettingsStore().values.sound = true;
	const sound = document.getElementById('move-sound') as HTMLAudioElement;
	sound.currentTime = 0;
	void sound.play().catch(() => {});
}
