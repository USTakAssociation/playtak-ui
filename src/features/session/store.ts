// The session: log in (player or guest), register, passwords, staying logged in, reconnecting, log out,
// and your name and rating.
import {defineStore}from 'pinia';
import {ref}from 'vue';
import {connection}from '../../shared/connection/connection.ts';
import {closeReason, link}from '../../shared/connection/status.ts';
import {commands}from '../../shared/protocol/protocol.ts';
import {notify}from '../../shared/notify.ts';
import {fetchRating}from '../../shared/ratings.ts';
import {useSettingsStore}from '../settings/store.ts';

// the buttons, or one of the forms
export type Panel = 'actions' | 'signUp' | 'logIn' | 'sendToken' | 'resetPassword';

const CLIENT = 'TakWeb-22.04.12';
// a guest keeps the same name for four hours, by its token
const GUEST_MS = 4 * 3600 * 1000;
// the first reconnect try, doubling to the most; each wait is cut by up to half at random so clients
// don't all return at once after an outage
const RETRY_MS = 5000;
const RETRY_MAX_MS = 30000;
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
	// out; remembered from a past visit (not yet confirmed); or in
	const status = ref<'out' | 'remembered' | 'in'>('out');
	// hidden while disconnected, back once the server lists players
	const playersListed = ref(true);
	const name = ref<string | null>(null);
	const rating = ref(0);

	// logged in elsewhere: don't reconnect until asked
	let anotherWindow = false;
	// times a log-in was sent again since the last welcome
	let tries = 0;
	let retry: ReturnType<typeof setTimeout> | null = null;
	// the last log-in sent, and the one the server welcomed: sent again after a dropped connection.
	// In memory only; logging out or a refused password forgets it.
	let sent: (() => void) | null = null;
	let again: (() => void) | null = null;
	// the log-in form's details, kept if asked once the server accepts them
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
		sent = () => {
			hello();
			connection.send(commands.login(you, password));
		};
		whenConnected(sent);
	}
	// a guest keeps its name while its token lasts
	function sendGuest(){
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
	}
	function guestLogIn(){
		sent = sendGuest;
		whenConnected(sendGuest);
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
		again = null;
		link.state = 'ok';
		// a retry still waiting would open one more connection after the log-out
		stopRetrying();
		for(const key of [...KEPT, 'isLoggedIn', 'guesttoken', 'guesttokendecay']){localStorage.removeItem(key);}
		name.value = null;
		rating.value = 0;
		loggedOut();
		if(connection.state < WebSocket.CLOSING){
			connection.close();
			notify('info', 'Disconnnecting from server....');
		}
	}

	// tries to connect, waiting longer each time, until the server asks for a log-in
	function retryLater(){
		if(retry !== null){return;}
		let wait = RETRY_MS;
		const next = () => {
			const delay = wait * (0.5 + Math.random() / 2);
			link.nextTryAt = Date.now() + delay;
			retry = setTimeout(() => {
				if(anotherWindow){
					retry = null;
					return;
				}
				link.attempt++;
				connect();
				wait = Math.min(wait * 2, RETRY_MAX_MS);
				next();
			}, delay);
		};
		next();
	}
	// the banner's Try now: a try at once, and the waits start short again
	function retryNow(){
		stopRetrying();
		link.attempt++;
		connect();
		retryLater();
	}
	function stopRetrying(){
		if(retry !== null){clearTimeout(retry);}
		retry = null;
	}

	async function welcome(you: string){
		tries = 0;
		link.state = 'ok';
		// a log-in made by hand, not one sent again after a reload or a dropped connection
		const byHand = sent !== null;
		again = sent ?? again;
		sent = null;
		loggedIn();
		// returning players stay on the landing page; new visitors go to the board, and so do guests who
		// log in by hand (one logged back in after a reload keeps the landing page, as a player does)
		const returningGuest = localStorage.getItem('guesttoken') && !localStorage.getItem('usr');
		if(!localStorage.getItem('isLoggedIn') || (returningGuest && byHand)){landing.value = false;}
		name.value = you;
		notify('success', `You're logged in, ${you}!`);
		document.title = 'Play Tak';
		// saved now, not after the rating: a slow ratings API, or a reload meanwhile, would lose them
		if(asked?.keep && !you.startsWith('Guest')){
			localStorage.setItem('keeploggedin', 'true');
			localStorage.setItem('usr', asked.name);
			localStorage.setItem('token', asked.password);
		}
		// a player's welcome ends any guest session, so a reload doesn't bring the guest back
		if(!you.startsWith('Guest')){
			localStorage.removeItem('guesttoken');
			localStorage.removeItem('guesttokendecay');
		}
		localStorage.setItem('isLoggedIn', 'true');
		const yours = await fetchRating(you);
		// logged out, or in as someone else, meanwhile
		if(name.value !== you){return;}
		rating.value = yours ?? 0;
	}

	// on load: a returning player skips the landing page if they chose to, and sees Play until the server answers
	function start(){
		// a guest who reloads while its token lasts is logged back in as the same guest
		const guest = localStorage.getItem('isLoggedIn') && localStorage.getItem('guesttoken') && Number(localStorage.getItem('guesttokendecay')) > Date.now();
		if(guest){again = sendGuest;}
		if((localStorage.getItem('usr') || guest) && useSettingsStore().values.hideLanding){landing.value = false;}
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
				const kept = localStorage.getItem('keeploggedin') === 'true';
				if((again || kept) && tries < 3){
					if(again){again();}
					else{
						hello();
						connection.send(commands.login(localStorage.getItem('usr') ?? '', localStorage.getItem('token') ?? ''));
					}
					tries++;
				}
				else{
					again = null;
					link.state = 'ok';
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
				again = null;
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
		connection.onClose((event) => {
			loggedOut();
			playersListed.value = false;
			name.value = null;
			if((again || localStorage.getItem('keeploggedin') === 'true') && !anotherWindow){
				// the banner says why once per drop, not again for each try that fails to connect
				if(link.state !== 'reconnecting'){
					Object.assign(link, {state: 'reconnecting', reason: closeReason(event.code), code: event.code, attempt: 0});
				}
				retryLater();
			}
			else{
				link.state = 'ok';
				notify('info', 'You\'re disconnected from server');
			}
		});
	}

	return {
		landing, panel, waiting, loginError, status, playersListed, name, rating,
		show, wait, loggedIn, loggedOut, connect, retryNow, logIn, guestLogIn, register, sendResetToken, resetPassword, changePassword, logOut, start
	};
});
