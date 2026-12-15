// Records how today's client plays real games, for the rules replay test (tests/unit/replay-real-games.test.ts).
//
//   pnpm build --mode e2e && node tests/fixtures/record-games.ts
//
// Fetches a sample of finished games from the public PlayTak games API, plays each through the
// old client in a headless browser exactly as the server would send it (an Observe line, then
// one Game# line per move), and saves the position the client holds after every ply.
// Re-run it only to widen the sample: the recorded positions are the reference the new code must match.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const API = 'https://api.playtak.com/v1/games-history';
const OUT = new URL('./real-games.json.gz', import.meta.url);

interface ApiGame {
	id: number; size: number; komi: number; pieces: number; capstones: number;
	opening: string; result: string; notation: string;
}
export interface RecordedGame {
	id: number; size: number; komi: number; pieces: number; capstones: number;
	opening: 'swap' | 'double black stack'; result: string;
	// server-format moves, e.g. "P A1", "M D5 C5 1"
	moves: string[];
	// the old client's board_history, one entry per ply plus the empty board first:
	// a string per square (file by file), bottom piece first, P/W/C white and p/w/c black
	positions: string[][];
}

async function fetchGames(query: string, pages: number): Promise<ApiGame[]>{
	const out: ApiGame[] = [];
	for(let page = 1; page <= pages; page++){
		const res = await fetch(`${API}?limit=500&page=${page}${query}`);
		if(!res.ok){throw new Error(`${res.status} from the games API`);}
		out.push(...(await res.json()).items);
	}
	return out;
}

// recent games are mostly 5x5 and 6x6, in both openings; top up the rarer sizes
const sample = [
	...(await fetchGames('', 3)),
	...(await fetchGames('&size=3', 1)).slice(0, 100),
	...(await fetchGames('&size=4', 1)).slice(0, 100),
	...(await fetchGames('&size=7', 1)).slice(0, 100),
	...(await fetchGames('&size=8', 1)).slice(0, 100)
].filter((g) => g.notation && g.result !== '0-0');
const games = [...new Map(sample.map((g) => [g.id, g])).values()];

const server = await preview({preview: {port: 0}, logLevel: 'warn'});
const browser = await chromium.launch();
try{
	const page = await browser.newPage();
	// no game server: every message comes from this script
	await page.routeWebSocket(/.*/, () => {});
	await page.goto(server.resolvedUrls!.local[0]);
	// server is a top-level const of the old classic scripts: global, but not on window,
	// so only an indirect eval can reach it
	// oxlint-disable-next-line no-eval
	await page.waitForFunction(() => (0, eval)('typeof boardProbe === "object" && typeof server === "object"'));

	const recorded: RecordedGame[] = [];
	for(const g of games){
		const moves = g.notation.split(',');
		const opening = g.opening === 'double black stack' ? 'double black stack' : 'swap';
		const positions = await page.evaluate(async({g, moves, openingCode}) => {
			// oxlint-disable-next-line no-eval
			const w = (0, eval)('({boardProbe, server})');
			// Observe id white black size time inc incScales komi pieces caps unrated tournament trigger amount opening
			await w.server.msg(`Observe ${g.id} white black ${g.size} 600 0 0 ${g.komi} ${g.pieces} ${g.capstones} 0 0 0 0 ${openingCode}`);
			for(const m of moves){await w.server.msg(`Game#${g.id} ${m}`);}
			return w.boardProbe.positions().map((pos: string[][]) => pos.map((sq) => sq.join('')));
		}, {g, moves, openingCode: opening === 'swap' ? 0 : 1});
		recorded.push({id: g.id, size: g.size, komi: g.komi, pieces: g.pieces, capstones: g.capstones, opening, result: g.result, moves, positions});
	}
	writeFileSync(OUT, gzipSync(JSON.stringify(recorded)));
	console.log(`recorded ${recorded.length} games, ${recorded.reduce((n, g) => n + g.moves.length, 0)} plies`);
}finally{
	await browser.close();
	await server.close();
}
