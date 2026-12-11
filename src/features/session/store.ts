// The session as the landing page and the header show it: whether the landing page is over the
// board, which of its parts shows, whether a form waits on the server, and whether the player is
// logged in. The old scripts still log in and read the forms; they tell this store what happened,
// through window.playtakSession.
import {defineStore}from 'pinia';
import {ref}from 'vue';

// the buttons, or one of the forms
export type Panel = 'actions' | 'signUp' | 'logIn' | 'sendToken' | 'resetPassword';

export const useSessionStore = defineStore('session', () => {
	const landing = ref(true);
	// none while a form waits on the server
	const panel = ref<Panel | null>('actions');
	const waiting = ref(false);
	const loginError = ref(false);
	// out; remembered from an earlier visit, before the server has said so; or in
	const status = ref<'out' | 'remembered' | 'in'>('out');
	// the header's Online entry: gone while the connection is down, back once the server lists who is on
	const playersListed = ref(true);

	function show(next: Panel){
		waiting.value = false;
		panel.value = next;
	}
	function wait(){
		panel.value = null;
		waiting.value = true;
	}
	function loggedIn(){
		waiting.value = false;
		loginError.value = false;
		status.value = 'in';
		panel.value = 'actions';
	}
	function loggedOut(){
		status.value = 'out';
		panel.value = 'actions';
	}

	return {landing, panel, waiting, loginError, status, playersListed, show, wait, loggedIn, loggedOut};
});
