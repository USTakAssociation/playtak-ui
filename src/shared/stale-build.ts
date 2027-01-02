// A page opened before a deploy still asks for that build's chunks (a page, the 3D board). The server keeps
// them a while (.github/deploy/deploy.sh), but once one fails to load the page reloads to get the new build:
// straight away, or once the game being played has ended, never in the middle of one. At most once a minute,
// so a chunk that can't load at all doesn't reload the page over and over.
import {watch}from 'vue';
import type {Router}from 'vue-router';

const KEY = 'reloaded-for-new-build';
const MINUTE = 60_000;

export function installStaleBuildReload(router: Router, playing: () => boolean){
	let target = '';
	let waiting = false;
	const go = () => {
		sessionStorage.setItem(KEY, String(Date.now()));
		if(target){location.assign(target);}
		else{location.reload();}
	};
	// Vite's event for a dynamic import that failed; the error still reaches the code that asked for it
	window.addEventListener('vite:preloadError', () => {
		if(waiting || Date.now() - Number(sessionStorage.getItem(KEY)) < MINUTE){return;}
		waiting = true;
		// after the router has said where it was going
		setTimeout(() => {
			if(!playing()){
				go();
				return;
			}
			const stop = watch(playing, (still) => {
				if(!still){
					stop();
					go();
				}
			});
		});
	});
	// a page that failed to load is where the reload goes
	router.onError((_error, to) => {target = to.fullPath;});
}
