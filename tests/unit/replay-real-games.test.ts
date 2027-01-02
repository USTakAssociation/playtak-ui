// Replays real PlayTak games through the new rules and checks them against today's client.
// The positions were recorded from the old client by tests/fixtures/record-games.ts.
import {describe, it, expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {TakGame} from '../../src/features/game/tak-game.ts';
import type {RecordedGame} from '../fixtures/record-games.ts';

const games: RecordedGame[] = JSON.parse(gunzipSync(readFileSync(new URL('../fixtures/real-games.json.gz', import.meta.url))).toString());
const newGame = (g: RecordedGame) => new TakGame({size: g.size, komi: g.komi, pieces: g.pieces, capstones: g.capstones, opening: g.opening});

describe(`${games.length} real games`, () => {
	it('cover every size, both openings and every kind of result', () => {
		expect(new Set(games.map((g) => g.size))).toEqual(new Set([3, 4, 5, 6, 7, 8]));
		expect(new Set(games.map((g) => g.opening))).toEqual(new Set(['swap', 'double black stack']));
		for(const r of ['R-0', '0-R', 'F-0', '0-F', '1-0', '0-1', '1/2-1/2']){expect(games.some((g) => g.result === r), r).toBe(true);}
	});

	it('reach the same position as the old client after every ply', () => {
		for(const g of games){
			const game = newGame(g);
			expect(game.position(), `game ${g.id} before the first ply`).toEqual(g.positions[0]);
			g.moves.forEach((move, i) => {
				game.play(move);
				expect(game.position(), `game ${g.id} after ply ${i + 1} (${move})`).toEqual(g.positions[i + 1]);
			});
		}
	});

	it('end with the result the server gave', () => {
		for(const g of games){
			const game = newGame(g);
			g.moves.forEach((move) => game.play(move));
			// resignation, time, abandonment and agreed draws are the server's to decide, not the board's
			const decidedOnBoard = /R|F/.test(g.result) || (g.result === '1/2-1/2' && game.result !== null);
			expect(game.result, `game ${g.id}`).toBe(decidedOnBoard ? g.result : null);
		}
	});

	it('undo every ply back to the position before it', () => {
		for(const g of games.filter((_, i) => i % 10 === 0)){
			const game = newGame(g);
			g.moves.forEach((move) => game.play(move));
			for(let ply = g.moves.length; ply > 0; ply--){
				game.undo();
				expect(game.position(), `game ${g.id} undo to ply ${ply - 1}`).toEqual(g.positions[ply - 1]);
				expect(game.result).toBe(null);
			}
		}
	});
});
