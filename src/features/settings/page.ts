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
	playMoveSound();
}

// The move sound through Web Audio, decoded once: restarting the <audio> element costs an iPhone a long
// frame, which made a move jump to its end, since the sound starts just before a move lands. iOS starts
// audio only from a tap: the sound is decoded once the page has loaded, and a tap or key press lets the
// context play. Until both have happened the element plays.
let audio: AudioContext | null = null;
let moveBuffer: AudioBuffer | null = null;

addEventListener('load', () => setTimeout(() => {
	audio = new AudioContext();
	const element = document.getElementById('move-sound') as HTMLAudioElement;
	// the source the browser picked, mp3 or ogg
	void fetch(element.currentSrc || 'audio/move.mp3')
		.then((r) => r.arrayBuffer())
		.then((data) => audio!.decodeAudioData(data))
		.then((buffer) => {moveBuffer = buffer;})
		// the element still plays
		.catch(() => {});
}));

function unlockAudio(){
	if(audio?.state === 'suspended'){void audio.resume();}
}
for(const kind of ['pointerdown', 'keydown']){document.addEventListener(kind, unlockAudio, {capture: true});}

export function playMoveSound(){
	if(!useSettingsStore().values.sound){return;}
	if(audio && moveBuffer && audio.state === 'running'){
		const source = audio.createBufferSource();
		source.buffer = moveBuffer;
		source.connect(audio.destination);
		source.start();
		return;
	}
	const element = document.getElementById('move-sound') as HTMLAudioElement;
	element.currentTime = 0;
	void element.play().catch(() => {});
}
