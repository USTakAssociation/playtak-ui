import {beforeEach, describe, expect, it, vi}from 'vitest';
import {createPinia, setActivePinia}from 'pinia';
import {useChatStore}from '../../src/features/chat/store.ts';
import {messageHtml}from '../../src/features/chat/markdown.ts';

let sent: string[];
let chat: ReturnType<typeof useChatStore>;

beforeEach(() => {
	vi.stubGlobal('localStorage', {getItem: () => null});
	setActivePinia(createPinia());
	sent = [];
	chat = useChatStore();
	chat.connect({send: (line) => sent.push(line), challenge(){}, myName: () => 'me'});
	chat.createRoom('global-');
	chat.selectRoom('global-');
	vi.useFakeTimers();
	vi.setSystemTime(new Date(2026, 11, 8, 9, 5));
});

const lines = (id: string) => chat.room(id)!.entries.map((e) => e.kind === 'message' ? `${e.name}: ${e.html}` : e.kind === 'separator' ? '----' : `${e.kind} ${e.text}`);

describe('chat store', () => {
	it('sends to the open room in its own words', () => {
		for(const id of ['global-', 'room-lobby', 'priv-carol', 'admin-admin']){
			chat.createRoom(id);
			chat.selectRoom(id);
			chat.send('hi');
		}
		expect(sent).toEqual(['Shout hi', 'ShoutRoom lobby hi', 'Tell carol hi', 'hi']);
	});

	it('writes the time only when it has changed', () => {
		chat.received('global', '', 'alice', 'one');
		chat.received('global', '', 'alice', 'two');
		vi.setSystemTime(new Date(2026, 11, 8, 9, 6));
		chat.insertTimeMarker('global-');
		chat.insertTimeMarker('global-');
		expect(lines('global-')).toEqual(['time 09:05', 'alice: one', 'alice: two', 'time 09:06']);
	});

	it('writes the game\'s new move before the next message', () => {
		chat.createRoom('priv-bob');
		chat.selectRoom('priv-bob');
		expect(chat.received('priv', 'bob', 'bob', 'gl', '1. a1')).toBe(true);
		expect(lines('priv-bob')).toEqual(['move 1. a1', 'time 09:05', 'bob: gl']);
	});

	it('ignores a room it does not have, except a private one, which it opens unread', () => {
		expect(chat.received('room', 'nowhere', 'x', 'y')).toBe(false);
		chat.received('priv', 'carol', 'carol', 'psst');
		expect(chat.order).toEqual(['global-', 'priv-carol']);
		expect(chat.room('priv-carol')!.unread).toBe(true);
	});

	it('lists a room with news right under the open one', () => {
		for(const id of ['room-a', 'room-b', 'room-c']){chat.createRoom(id);}
		chat.received('room', 'c', 'x', 'y');
		expect(chat.order).toEqual(['global-', 'room-c', 'room-a', 'room-b']);
	});

	it('separates games in a room once each, never at the top', () => {
		chat.createRoom('room-a-b');
		chat.insertGameSeparator('room-a-b', 1);
		chat.insertMoveMarker('room-a-b', '1-0');
		chat.insertGameSeparator('room-a-b', 1);
		chat.insertGameSeparator('room-a-b', 2);
		chat.insertGameSeparator('room-a-b', 2);
		expect(lines('room-a-b')).toEqual(['move 1-0', '----']);
	});

	it('leaves a server room on closing, and goes back to Global when it was open', () => {
		chat.createRoom('room-lobby');
		chat.selectRoom('room-lobby');
		chat.createRoom('priv-carol');
		chat.closeRoom('room-lobby');
		chat.closeRoom('priv-carol');
		chat.closeRoom('global-');
		expect(sent).toEqual(['LeaveRoom lobby']);
		expect(chat.current).toBe('global-');
		expect(chat.order).toEqual(['global-']);
	});
});

describe('message formatting', () => {
	it('escapes before formatting', () => {
		expect(messageHtml('<b>**x**</b>', '')).toBe('&lt;b&gt;<strong>x</strong>&lt;/b&gt;');
	});

	it('picks out your name as a whole word, but not inside a link', () => {
		expect(messageHtml('hi me, meme', 'me')).toBe('hi <span class="chatmyname">me</span>, meme');
		expect(messageHtml('see https://x.example/me', 'me')).not.toContain('chatmyname');
		expect(messageHtml('a.b', 'a.b')).toBe('<span class="chatmyname">a.b</span>');
	});
});
