// Records what a real server sends each client through a scripted evening of play, for the
// session replay test (tests/e2e/sessions.e2e.js).
//
//   pnpm build && pnpm preview --port 4174 &   # the client
//   node tests/fixtures/record-sessions.ts [client url]
//
// Needs a local game server on ws://localhost:9999 (the client's localhost default) with the
// players uitest1 and uitest2, password "password". Two players seek, chat, play a game with
// placements, walls, a capstone, spreads, an undo, a draw offer and extra time, resign, rematch,
// and one of them drops and reconnects mid-game; a guest watches and chats; a fourth visitor
// types a wrong password. Every socket's lines are saved in order, as one session each.
//
// A player's own moves are not echoed by the server, so they are recorded as the client
// handled them, as a Game# line, to keep each session a consistent game.
// Re-run it only to change the scenario, then re-run snapshot-sessions.ts on today's client.
import {chromium, type Page} from '@playwright/test';
import {writeFileSync} from 'node:fs';

const URL = process.argv[2] ?? 'http://localhost:4174/';
const OUT = new globalThis.URL('./sessions.json', import.meta.url);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const sessions: Record<string, string[]> = {};
const current = new Map<Page, string[]>();

const browser = await chromium.launch();
async function open(role: string): Promise<Page>{
	const page = await (await browser.newContext({viewport: {width: 1280, height: 800}})).newPage();
	page.on('pageerror', (e) => console.log(`  ${role} pageerror:`, e.message));
	let n = 0;
	page.on('websocket', (ws) => {
		const lines: string[] = [];
		sessions[n++ ? `${role}-${n}` : role] = lines;
		current.set(page, lines);
		ws.on('framereceived', (f) => lines.push(String(f.payload).replace(/[\n\r]+$/, '')));
	});
	await page.goto(URL);
	await page.waitForFunction('typeof server === "object" && typeof board === "object"');
	await page.evaluate("hideElement('landing')");
	return page;
}
const run = (page: Page, js: string) => page.evaluate(js);
const until = (page: Page, js: string, timeout = 10000) => page.waitForFunction(js, null, {timeout});

async function login(page: Page, name: string, password = 'password'){
	await run(page, 'server.connect()');
	await until(page, 'server.connection && server.connection.readyState === 1');
	await run(page, `document.getElementById('login-username').value = '${name}'; document.getElementById('login-pwd').value = '${password}'; document.getElementById('keeploggedin').checked = true; server.login()`);
}
// a move as the player makes it: sent to the server, and played on their own board
async function play(page: Page, move: string){
	const line = await run(page, `"Game#" + gameData.id + " ${move}"`) as string;
	await run(page, `sendMove(${JSON.stringify(move)})`);
	current.get(page)!.push(line);
	await run(page, `server.msg(${JSON.stringify(line)})`);
	await sleep(400);
}
const moves = (page: Page, n: number) => until(page, `gameData.move_count === ${n}`);

try{
	const a = await open('alice'), b = await open('bob'), c = await open('watcher'), d = await open('typo');

	await login(d, 'uitest1', 'not-the-password');
	await sleep(1500);
	await d.context().close();

	await login(a, 'uitest1');
	await login(b, 'uitest2');
	await until(a, 'server.loggedin'); await until(b, 'server.loggedin');
	// a game left over from an earlier run would be resumed on login, and blocks a new seek
	for(const p of [a, b]){await run(p, 'if(gameData.id && !gameData.is_scratch){server.resign()}');}
	await sleep(1500);
	await run(c, 'server.guestlogin()');
	await until(c, 'server.loggedin');

	await run(a, `server.chat('global', '', 'hello everyone')`);
	await run(b, `server.chat('priv', 'uitest1', 'hi alice, game?')`);
	await sleep(500);

	// bob's own seek is withdrawn when the game starts
	await run(b, `server.send(TakProtocol.commands.seek({size: 6, time: 900, increment: 20, incrementScales: false, color: 'A', komi: 0, pieces: 30, capstones: 1, unrated: false, tournament: false, triggerMove: 0, timeAmount: 0, opening: 'swap', opponent: ''}))`);
	await run(a, `server.send(TakProtocol.commands.seek({size: 5, time: 600, increment: 10, incrementScales: false, color: 'W', komi: 4, pieces: 21, capstones: 1, unrated: false, tournament: false, triggerMove: 20, timeAmount: 300, opening: 'swap', opponent: ''}))`);
	const seek = await until(b, `playtakLobby.seeks.find((s) => s.player === 'uitest1')?.id`).then((h) => h.jsonValue());
	await sleep(500);
	await run(b, `server.acceptseek(${seek}, true)`);
	await until(a, 'gameData.id > 0 && !gameData.is_scratch'); await until(b, 'gameData.id > 0 && !gameData.is_scratch');
	const game = await run(a, 'gameData.id') as number;

	await until(c, `playtakLobby.games.some((g) => g.id === ${game})`);
	await run(c, `server.observegame(playtakLobby.games.find((g) => g.id === ${game}))`);
	await until(c, 'gameData.observing');
	await run(c, `server.chat('room', 'uitest1-uitest2', 'good luck both')`);

	await play(a, 'P A1'); await moves(b, 1);
	await play(b, 'P E5'); await moves(a, 2);
	await play(a, 'P C3'); await moves(b, 3);
	await play(b, 'P D4 W'); await moves(a, 4);
	await play(a, 'P B3 C'); await moves(b, 5);
	await play(b, 'P E4'); await moves(a, 6);
	await play(a, 'M C3 C4 1'); await moves(b, 7);
	// alice takes it back, bob agrees
	await run(a, 'server.undo()'); await sleep(500);
	await run(b, 'server.undo()');
	await moves(a, 6); await moves(b, 6);
	await play(a, 'M C3 C2 1'); await moves(b, 7);
	await play(b, 'P A5'); await moves(a, 8);
	await play(a, 'M B3 B4 1'); await moves(b, 9);
	await run(a, 'server.draw()'); await sleep(500);
	await run(a, 'server.draw()'); await sleep(500);
	await run(b, 'server.giveTime()'); await sleep(500);
	await play(b, 'M E4 E3 1'); await moves(a, 10);
	await run(c, `server.chat('room', 'uitest1-uitest2', 'nice spread')`);
	await sleep(500);
	await run(a, 'server.resign()');
	await until(a, 'gameData.is_game_end'); await until(c, 'gameData.is_game_end');
	await sleep(1500);

	// a rematch: alice asks, bob takes the seek aimed at him
	await run(a, 'server.rematch()');
	await until(b, `playtakLobby.seeks.some((s) => s.player === 'uitest1' && s.opponent === 'uitest2')`);
	await run(b, 'server.rematch()');
	await until(a, `gameData.id > ${game} && !gameData.is_scratch`); await until(b, `gameData.id > ${game} && !gameData.is_scratch`);
	await sleep(500);
	await play(b, 'P A1'); await moves(a, 1);
	await play(a, 'P E5'); await moves(b, 2);

	// bob's connection drops; he is kept logged in, so the client reconnects and the game resumes
	await run(b, 'server.connection.close()');
	await until(b, 'server.loggedin === false');
	await until(b, 'server.loggedin && gameData.move_count === 2 && !gameData.is_scratch', 20000);
	await sleep(1000);
	await play(b, 'P C3'); await moves(a, 3);
	await run(a, 'server.resign()');
	await until(b, 'gameData.is_game_end');
	await sleep(1500);

	writeFileSync(OUT, JSON.stringify(sessions, null, '\t') + '\n');
	for(const [name, lines] of Object.entries(sessions)){console.log(`${name}: ${lines.length} lines`);}
}finally{
	await browser.close();
}
