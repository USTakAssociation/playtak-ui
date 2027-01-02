// A game to review from the URL, /?load=<PTN or TPS>: on the board once it has started, and again on each visit
// to such an address from inside the app. The games history links there in the same tab, since the server
// allows one connection and a second tab's would drop the first's.
import {watch}from 'vue';
import type {Router}from 'vue-router';
import {useSessionStore}from '../session/store.ts';
import {load}from './play.ts';

let router: Router | null = null;
let started = false;

function reviewAsked(){
	const route = router?.currentRoute.value;
	const text = route?.query.load;
	if(!started || route?.name !== 'home' || typeof text !== 'string'){return;}
	document.title = 'Tak Review';
	useSessionStore().landing = false;
	load(text);
}

export function installReview(r: Router){
	router = r;
	watch(() => r.currentRoute.value.fullPath, reviewAsked);
}

// the board's first start; a later one (a switch between 2D and 3D) keeps the game it had
export function boardStarted(){
	if(started){return;}
	started = true;
	reviewAsked();
}
