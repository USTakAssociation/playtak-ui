// Records what a client makes of each recorded session (sessions.json), as the reference the
// session replay test (tests/e2e/sessions.e2e.js) holds new code to.
//
//   node tests/fixtures/snapshot-sessions.ts <client url>
//
// Point it at a build of today's client, not the code under test: build the last commit in a
// separate worktree (git worktree add, vite build, vite preview) and pass that preview's URL.
import {chromium} from '@playwright/test';
import {readFileSync, writeFileSync} from 'node:fs';
import {replaySession} from '../e2e/session-replay.js';

const url = process.argv[2];
if(!url){throw new Error('usage: node tests/fixtures/snapshot-sessions.ts <client url>');}
const sessions: Record<string, string[]> = JSON.parse(readFileSync(new URL('./sessions.json', import.meta.url), 'utf8'));

const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const expected: Record<string, unknown> = {};
try{
	for(const [name, lines] of Object.entries(sessions)){
		const page = await (await browser.newContext({viewport: {width: 1280, height: 800}})).newPage();
		expected[name] = await replaySession(page, url, lines);
		await page.context().close();
		console.log(name);
	}
}finally{
	await browser.close();
}
writeFileSync(new URL('./sessions-expected.json', import.meta.url), JSON.stringify(expected, null, '\t') + '\n');
