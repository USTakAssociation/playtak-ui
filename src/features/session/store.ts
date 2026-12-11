// The session: logging in, as a player or a guest, registering, resetting and changing a password,
// staying logged in across visits and reconnecting when the connection drops, and logging out; who
// you are and your rating; and what the landing page and the header show of it.
import {defineStore}from 'pinia';
import {ref}from 'vue';
import {connection}from '../../shared/connection/connection.ts';
import {commands}from '../../shared/protocol/protocol.ts';
import {notify}from '../../shared/notify.ts';
import {fetchRating}from '../../shared/ratings.ts';
import {useSettingsStore}from '../settings/store.ts';

// the buttons, or one of the forms
export type Panel = 'actions' | 'signUp' | 'logIn' | 'sendToken' | 'resetPassword';

const CLIENT = 'TakWeb-22.04.12';
// a guest keeps the same name for four hours, by its token
const GUEST_MS = 4 * 3600 * 1000;
const RETRY_MS = 5000;
// what staying logged in keeps between visits
const KEPT = ['keeploggedin', 'usr', 'token'];

// twenty letters, for a guest to be known by
export function guestToken(){
	const bytes = crypto.getRandomValues(new Uint8Array(20));
	return [...bytes].map((b) => String.fromCharCode(97 + b % 26)).join('');
}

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
	const name = ref<string | null>(null);
	const rating = ref(0);

	// logged in from another window: no connecting again until a log-in is asked for
	let anotherWindow = false;
	// times a kept log-in was sent since the last welcome
	let tries = 0;
	let retry: ReturnType<typeof setTimeout> | null = null;
	// what the log-in form sent, kept if it asked to be once the server lets it in
	let asked: {name: string; password: string; keep: boolean} | null = null;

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

	function connect(){
		if(!anotherWindow){connection.connect();}
	}
	// connects, then runs action once the socket is open
	function whenConnected(action: () => void){
		anotherWindow = false;
		connect();
		connection.whenOpen(action);
	}
	function hello(){
		connection.send(commands.client(CLIENT));
		connection.send(commands.protocol(4));
	}

	function logIn(user: string, password: string, keep: boolean){
		const you = user.replace(/\s/g, '');
		asked = {name: you, password, keep};
		whenConnected(() => {
			hello();
			connection.send(commands.login(you, password));
		});
	}
	function guestLogIn(){
		whenConnected(() => {
			const now = Date.now();
			const expires = Number(localStorage.getItem('guesttokendecay'));
			let token = localStorage.getItem('guesttoken');
			if(!token || !expires || now >= expires){
				token = guestToken();
				localStorage.setItem('guesttoken', token);
			}
			localStorage.setItem('guesttokendecay', String(now + GUEST_MS));
			hello();
			connection.send(commands.guestLogin(token));
		});
	}
	function register(user: string, email: string, retyped: string){
		whenConnected(() => {
			wait();
			if(email !== retyped){
				notify('danger', 'Email addresses don\'t match');
				show('signUp');
				return;
			}
			connection.send(commands.register(user, email));
		});
	}
	function sendResetToken(user: string, email: string){
		whenConnected(() => {
			wait();
			connection.send(commands.sendResetToken(user, email));
		});
	}
	function resetPassword(user: string, token: string, password: string, retyped: string){
		whenConnected(() => {
			if(password !== retyped){notify('danger', 'Passwords don\'t match');}
			else{connection.send(commands.resetPassword(user, token, password));}
		});
	}
	function changePassword(current: string, next: string, retyped: string){
		whenConnected(() => {
			if(next !== retyped){notify('danger', 'Passwords don\'t match');}
			else{connection.send(commands.changePassword(current, next));}
		});
	}
	function logOut(){
		for(const key of [...KEPT, 'isLoggedIn', 'guesttoken', 'guesttokendecay']){localStorage.removeItem(key);}
		name.value = null;
		rating.value = 0;
		loggedOut();
		if(connection.state < WebSocket.CLOSING){
			connection.close();
			notify('info', 'Disconnnecting from server....');
		}
	}

	// tries to connect every five seconds until the server asks for a log-in
	function retryLater(){
		if(retry !== null){return;}
		retry = setTimeout(function again(){
			if(anotherWindow){
				retry = null;
				return;
			}
			connect();
			retry = setTimeout(again, RETRY_MS);
		}, RETRY_MS);
	}
	function stopRetrying(){
		if(retry !== null){clearTimeout(retry);}
		retry = null;
	}

	async function welcome(you: string){
		tries = 0;
		loggedIn();
		// a player who has been in before stays on the landing page; a guest coming back, or anyone new, goes to the board
		const returningGuest = localStorage.getItem('guesttoken') && !localStorage.getItem('usr');
		if(returningGuest || !localStorage.getItem('isLoggedIn')){landing.value = false;}
		name.value = you;
		notify('success', `You're logged in, ${you}!`);
		document.title = 'Play Tak';
		const yours = await fetchRating(you);
		// logged out, or in as someone else, meanwhile
		if(name.value !== you){return;}
		rating.value = yours ?? 0;
		if(asked?.keep && !you.startsWith('Guest')){
			localStorage.setItem('keeploggedin', 'true');
			localStorage.setItem('usr', asked.name);
			localStorage.setItem('token', asked.password);
		}
		localStorage.setItem('isLoggedIn', 'true');
	}

	// as the page opens: one who has been in before skips the landing page if they chose to, and sees
	// Play rather than the log-in buttons until the server says
	function start(){
		if(localStorage.getItem('usr') && useSettingsStore().values.hideLanding){landing.value = false;}
		if(localStorage.getItem('isLoggedIn')){status.value = 'remembered';}
		listen();
	}

	function listen(){
		// a guest's token lasts while they keep coming back within four hours
		const refresh = () => {
			const expires = Number(localStorage.getItem('guesttokendecay'));
			if(expires && Date.now() < expires){localStorage.setItem('guesttokendecay', String(Date.now() + GUEST_MS));}
		};
		refresh();
		setInterval(refresh, 3600 * 1000);

		connection.onEvent((ev) => {
			if(ev.type === 'loginPrompt'){
				stopRetrying();
				if(localStorage.getItem('keeploggedin') === 'true' && tries < 3){
					hello();
					connection.send(commands.login(localStorage.getItem('usr') ?? '', localStorage.getItem('token') ?? ''));
					tries++;
				}
				else{
					for(const key of [...KEPT, 'isLoggedIn']){localStorage.removeItem(key);}
					loggedOut();
				}
			}
			else if(ev.type === 'welcome'){void welcome(ev.name);}
			else if(ev.type === 'registered'){
				notify('success', 'You\'re registered! Check mail for password');
				show('logIn');
			}
			else if(ev.type === 'registrationError'){
				console.error('Registration Error: ', ev.text);
				notify('danger', ev.text);
				show('signUp');
			}
			else if(ev.type === 'resetTokenError'){
				notify('danger', ev.text);
				show('sendToken');
			}
			else if(ev.type === 'authenticationFailure'){
				for(const key of KEPT){localStorage.removeItem(key);}
				loginError.value = true;
				notify('danger', 'Authentication failure');
			}
			else if(ev.type === 'wrongPassword'){loginError.value = true;}
			else if(ev.type === 'alreadyLoggedIn'){
				notify('warning', 'You\'re already logged in from another window');
				connection.close();
			}
			else if(ev.type === 'passwordChanged'){notify('success', 'Password changed!');}
			else if(ev.type === 'resetTokenSent'){show('resetPassword');}
			else if(ev.type === 'wrongToken'){notify('danger', 'Wrong token. Try again');}
			else if(ev.type === 'passwordReset'){
				notify('danger', 'Password changed. Login with your new password.');
				show('logIn');
			}
			else if(ev.type === 'message' && ev.text.includes('You\'ve logged in from another window. Disconnecting')){
				anotherWindow = true;
			}
			else if(ev.type === 'onlinePlayers'){playersListed.value = true;}
		});
		connection.onClose(() => {
			loggedOut();
			playersListed.value = false;
			name.value = null;
			if(localStorage.getItem('keeploggedin') === 'true' && !anotherWindow){
				notify('info', 'Connection lost. Trying to reconnect...');
				retryLater();
			}
			else{
				notify('info', 'You\'re disconnected from server');
			}
		});
	}

	return {
		landing, panel, waiting, loginError, status, playersListed, name, rating,
		show, wait, loggedIn, loggedOut, connect, logIn, guestLogIn, register, sendResetToken, resetPassword, changePassword, logOut, start
	};
});
