// window.playtakSession: the session store as the old scripts reach it: who you are, connecting,
// logging out, and the landing page they show and hide. Deleted once the game and start-up move to Vue.
import type {Pinia}from 'pinia';
import {useSessionStore}from '../features/session/store.ts';

declare global{
	interface Window{playtakSession: ReturnType<typeof makeBridge>}
}

export function installSessionBridge(pinia: Pinia){
	window.playtakSession = makeBridge(pinia);
}

function makeBridge(pinia: Pinia){
	const session = useSessionStore(pinia);
	session.start();
	return {
		get name(){return session.name;},
		get loggedIn(){return session.status === 'in';},
		connect: () => session.connect(),
		guestLogIn: () => session.guestLogIn(),
		// for tests/fixtures/record-sessions.ts
		logIn: (user: string, password: string, keep: boolean) => session.logIn(user, password, keep),
		logOut: () => session.logOut(),
		showLanding(){session.landing = true;},
		hideLanding(){session.landing = false;}
	};
}
