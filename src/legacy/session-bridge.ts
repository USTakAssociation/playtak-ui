// window.playtakSession: the session store for server.ts, the bridges and tests.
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
