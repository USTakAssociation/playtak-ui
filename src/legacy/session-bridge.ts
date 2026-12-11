// window.playtakSession: what the old scripts tell the session store as they log in and out, and
// the landing page they show and hide. Deleted once logging in moves to Vue.
import {nextTick}from 'vue';
import type {Pinia}from 'pinia';
import {useSessionStore, type Panel}from '../features/session/store.ts';

declare global{
	interface Window{playtakSession: ReturnType<typeof makeBridge>}
}

export function installSessionBridge(pinia: Pinia){
	window.playtakSession = makeBridge(pinia);
}

function makeBridge(pinia: Pinia){
	const session = useSessionStore(pinia);
	return {
		show: (panel: Panel) => session.show(panel),
		wait: () => session.wait(),
		loginFailed(){session.loginError = true;},
		loggedIn: () => session.loggedIn(),
		loggedOut: () => session.loggedOut(),
		// logged in on an earlier visit: Play rather than the sign-up and log-in buttons, until the server says
		remembered(){session.status = 'remembered';},
		showLanding(){session.landing = true;},
		hideLanding(){session.landing = false;},
		// the header's Events link
		async showEvents(){
			session.landing = true;
			await nextTick();
			document.getElementById('events')?.scrollIntoView();
		}
	};
}
