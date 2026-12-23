// The WebSocket to the Tak server: each line in becomes a typed event for listeners; no page access.
import {parse, type ServerEvent}from '../protocol/protocol.ts';

// a socket still opening after this is replaced by a fresh one: a handshake the network stalls can wait
// minutes for the browser to fail it. A healthy one takes well under a second, even from far away; on a
// lossy line a fresh try beats waiting out the old one's resends (1s, then 3s, then 7s).
export const CONNECT_MS = 5000;

export type EventListener = (event: ServerEvent, line: string) => void;
export type CloseListener = (event: CloseEvent) => void;

// this host's /ws, or port 9999 of a local or LAN server in development
export function serverUrl(location: {host: string; hostname: string}): string{
	const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname.startsWith('192.168.');
	return local ? `ws://${location.hostname}:9999/ws` : `wss://${location.host}/ws`;
}

export class Connection{
	private socket: WebSocket | null = null;
	private listeners = new Set<EventListener>();
	private closeListeners = new Set<CloseListener>();
	// what to do once the opening socket opens; the latest wish wins
	private pending: (() => void) | null = null;
	private decoder = new TextDecoder();

	constructor(private url: () => string){}

	// the socket's WebSocket readyState; CLOSED when there is none
	get state(): number{
		return this.socket?.readyState ?? WebSocket.CLOSED;
	}

	// Opens the socket unless one is open or opening
	connect(){
		if(this.state <= WebSocket.OPEN){return;}
		const socket = new WebSocket(this.url(), 'binary');
		socket.binaryType = 'arraybuffer';
		this.socket = socket;
		// a socket replaced while still closing (log out, then straight back in) has no say in the new session
		const current = () => this.socket === socket;
		setTimeout(() => {
			if(!current() || socket.readyState !== WebSocket.CONNECTING){return;}
			console.warn(`Connection to ${socket.url} still opening after ${CONNECT_MS / 1000}s; trying again`);
			// never opened, so nothing listening has a session to lose: no close event, and a log-in waiting goes on the new one
			socket.onopen = socket.onerror = socket.onmessage = socket.onclose = null;
			socket.close();
			this.socket = null;
			this.connect();
		}, CONNECT_MS);
		socket.onopen = () => {
			if(!current()){return;}
			const pending = this.pending;
			this.pending = null;
			pending?.();
		};
		socket.onerror = () => {
			// Browsers hide WebSocket failure details on purpose; the close event has the code.
			console.error(`Connection error on ${socket.url} (readyState ${socket.readyState})`);
		};
		socket.onmessage = (message: MessageEvent<ArrayBuffer | string>) => {
			if(!current()){return;}
			const text = typeof message.data === 'string' ? message.data : this.decoder.decode(message.data);
			const line = text.replace(/[\n\r]+$/, '');
			const event = parse(line);
			for(const listener of this.listeners){listener(event, line);}
		};
		socket.onclose = (event) => {
			console.warn(`Connection closed: code=${event.code} reason=${event.reason || '(none)'} wasClean=${event.wasClean}`);
			if(!current()){return;}
			this.pending = null;
			for(const listener of this.closeListeners){listener(event);}
		};
	}

	// Runs action now if the socket is open, or once it opens
	whenOpen(action: () => void){
		if(this.state === WebSocket.OPEN){
			action();
		}
		else if(this.state === WebSocket.CONNECTING){
			this.pending = action;
		}
	}

	// Sends a line if the socket is open; returns whether it went
	send(line: string): boolean{
		if(this.state !== WebSocket.OPEN){return false;}
		this.socket!.send(line + '\n');
		return true;
	}

	close(){
		this.socket?.close();
	}

	// Gives up on a socket that has stopped answering: a dead one can take minutes to report closed, so
	// its handlers go first and the close listeners run now
	drop(){
		const socket = this.socket;
		if(!socket){return;}
		socket.onopen = socket.onerror = socket.onmessage = socket.onclose = null;
		socket.close();
		this.socket = null;
		this.pending = null;
		const event = {code: 4000, reason: 'no reply', wasClean: false} as CloseEvent;
		for(const listener of this.closeListeners){listener(event);}
	}

	// Calls listener with every event from the server; returns how to stop
	onEvent(listener: EventListener){
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	onClose(listener: CloseListener){
		this.closeListeners.add(listener);
		return () => this.closeListeners.delete(listener);
	}
}

export const connection = new Connection(() => serverUrl(window.location));
