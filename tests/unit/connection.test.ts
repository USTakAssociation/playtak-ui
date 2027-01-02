import {beforeEach, describe, expect, it, vi}from 'vitest';
import {CONNECT_MS, Connection, serverUrl}from '../../src/shared/connection/connection.ts';

// a socket the test opens, feeds and closes by hand
class FakeSocket{
	static CONNECTING = 0;
	static OPEN = 1;
	static CLOSING = 2;
	static CLOSED = 3;
	static last: FakeSocket;
	readyState = FakeSocket.CONNECTING;
	binaryType = 'blob';
	sent: string[] = [];
	onopen?: () => void;
	onerror?: () => void;
	onmessage?: (m: {data: ArrayBuffer | string}) => void;
	onclose?: (e: Partial<CloseEvent>) => void;
	constructor(public url: string, public protocol: string){
		FakeSocket.last = this;
	}
	send(line: string){
		this.sent.push(line);
	}
	open(){
		this.readyState = FakeSocket.OPEN;
		this.onopen?.();
	}
	receive(text: string){
		this.onmessage?.({data: new TextEncoder().encode(text).buffer});
	}
	close(){
		this.readyState = FakeSocket.CLOSED;
		this.onclose?.({code: 1000, reason: '', wasClean: true});
	}
}

let connection: Connection;

beforeEach(() => {
	vi.stubGlobal('WebSocket', FakeSocket);
	vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	connection = new Connection(() => 'wss://example/ws');
});

describe('the server address', () => {
	it('is this host\'s /ws, or port 9999 of a local server', () => {
		expect(serverUrl({host: 'playtak.com', hostname: 'playtak.com'})).toBe('wss://playtak.com/ws');
		expect(serverUrl({host: 'localhost:5173', hostname: 'localhost'})).toBe('ws://localhost:9999/ws');
		expect(serverUrl({host: '192.168.1.5:5173', hostname: '192.168.1.5'})).toBe('ws://192.168.1.5:9999/ws');
	});
});

describe('the connection', () => {
	it('turns each line into an event for every listener, and stops calling one that unsubscribes', () => {
		const a = vi.fn();
		const b = vi.fn();
		connection.onEvent(a);
		const stop = connection.onEvent(b);
		connection.connect();
		FakeSocket.last.open();
		FakeSocket.last.receive('Shout <alice> héllo ♟\n');
		expect(a).toHaveBeenCalledWith({type: 'shout', player: 'alice', text: 'héllo ♟'}, 'Shout <alice> héllo ♟');
		stop();
		FakeSocket.last.receive('Shout <bob> hi');
		expect(a).toHaveBeenCalledTimes(2);
		expect(b).toHaveBeenCalledTimes(1);
	});

	it('opens one socket at a time, and a new one once the last has closed', () => {
		connection.connect();
		const first = FakeSocket.last;
		connection.connect();
		expect(FakeSocket.last).toBe(first);
		first.close();
		connection.connect();
		expect(FakeSocket.last).not.toBe(first);
	});

	it('does what waits for the socket once it opens, the latest wish only', () => {
		connection.connect();
		const early = vi.fn();
		const late = vi.fn();
		connection.whenOpen(early);
		connection.whenOpen(late);
		expect(late).not.toHaveBeenCalled();
		FakeSocket.last.open();
		expect([early.mock.calls.length, late.mock.calls.length]).toEqual([0, 1]);
		connection.whenOpen(early);
		expect(early).toHaveBeenCalledTimes(1);
	});

	it('sends a line only while open, and tells close listeners', () => {
		expect(connection.send('PING')).toBe(false);
		connection.connect();
		FakeSocket.last.open();
		expect(connection.send('PING')).toBe(true);
		expect(FakeSocket.last.sent).toEqual(['PING\n']);
		const closed = vi.fn();
		connection.onClose(closed);
		connection.close();
		expect(closed).toHaveBeenCalledOnce();
		expect(connection.state).toBe(FakeSocket.CLOSED);
	});

	it('ignores a socket still closing once a new one opens: its close, its lines, and the login waiting', () => {
		const closed = vi.fn();
		const heard = vi.fn();
		connection.onClose(closed);
		connection.onEvent(heard);
		connection.connect();
		const old = FakeSocket.last;
		old.open();
		// logged out, and back in before the old socket has finished closing
		old.readyState = FakeSocket.CLOSING;
		connection.connect();
		const fresh = FakeSocket.last;
		expect(fresh).not.toBe(old);
		const login = vi.fn();
		connection.whenOpen(login);
		old.receive('Welcome old!\n');
		old.readyState = FakeSocket.CLOSED;
		old.onclose?.({code: 1000, reason: '', wasClean: true});
		old.onopen?.();
		expect(closed).not.toHaveBeenCalled();
		expect(heard).not.toHaveBeenCalled();
		expect(login).not.toHaveBeenCalled();
		fresh.open();
		expect(login).toHaveBeenCalledOnce();
	});

	it('drops a socket that stopped answering: close listeners now, nothing more from it, and a new one may open', () => {
		const events = vi.fn();
		const closed = vi.fn();
		connection.onEvent(events);
		connection.onClose(closed);
		connection.connect();
		const dead = FakeSocket.last;
		dead.open();
		connection.drop();
		expect(closed).toHaveBeenCalledOnce();
		expect(closed.mock.calls[0][0].code).toBe(4000);
		dead.receive('Welcome bob!');
		expect(events).not.toHaveBeenCalled();
		expect(connection.state).toBe(FakeSocket.CLOSED);
		connection.connect();
		expect(FakeSocket.last).not.toBe(dead);
	});

	it('replaces a socket still opening after CONNECT_MS with a fresh one, keeping the log-in waiting; an open one is kept', () => {
		vi.useFakeTimers();
		try{
			const closed = vi.fn();
			const login = vi.fn();
			connection.onClose(closed);
			connection.connect();
			connection.whenOpen(login);
			const stuck = FakeSocket.last;
			vi.advanceTimersByTime(CONNECT_MS - 1);
			expect(FakeSocket.last).toBe(stuck);
			vi.advanceTimersByTime(1);
			const fresh = FakeSocket.last;
			expect(fresh).not.toBe(stuck);
			expect(stuck.readyState).toBe(FakeSocket.CLOSED);
			// it never opened, so no session was lost
			expect(closed).not.toHaveBeenCalled();
			fresh.open();
			expect(login).toHaveBeenCalledOnce();
			vi.advanceTimersByTime(CONNECT_MS);
			expect(FakeSocket.last).toBe(fresh);
			expect(connection.state).toBe(FakeSocket.OPEN);
		}
		finally{
			vi.useRealTimers();
		}
	});
});
