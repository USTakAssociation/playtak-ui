/**
 * Real server sessions, replayed: the client must make of every line what the
 * client of record did (tests/fixtures/sessions-expected.json, from
 * snapshot-sessions.ts). Covers seeks, chat, watching, a full game with walls,
 * a capstone, spreads, undo, draw offers and given time, resigning, a rematch,
 * a resumed game after a dropped connection, and a wrong password.
 */

import {test, expect}from '@playwright/test';
import {readFileSync}from 'node:fs';
import {replaySession}from './session-replay.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
const sessions = read('sessions.json');
const expected = read('sessions-expected.json');

// each replays a whole recorded session, which takes 20 to 30 s while the other specs share the machine
test.describe.configure({timeout: 60_000});

for(const [name, lines] of Object.entries(sessions)){
	test(`session: ${name}`, async({page, baseURL}) => {
		expect(await replaySession(page, baseURL + '/', lines)).toEqual(expected[name]);
	});
}
