// Moves the rules must refuse. Real games (replay-real-games.test.ts) only contain legal ones.
import {describe, it, expect} from 'vitest';
import {TakGame, IllegalMove} from '../../src/game/tak-game.ts';

function game(moves: string[], size = 5): TakGame{
	const g = new TakGame({size});
	moves.forEach((m) => g.play(m));
	return g;
}
const OPENED = ['P A1', 'P E5'];

describe('illegal moves are refused and change nothing', () => {
	const cases: [string, string[], string, number?][] = [
		['placing on an occupied square', OPENED, 'P A1'],
		['a wall in the opening', [], 'P A1 W'],
		['a capstone in the opening', [], 'P A1 C'],
		['moving a stack in the opening', ['P A1'], 'M A1 A2 1'],
		// after the opening black owns a1 and white owns e5
		['moving a stack you do not control', [...OPENED, 'P B1'], 'M E5 E4 1'],
		['carrying more than the stack holds', [...OPENED, 'P B1', 'P C1'], 'M B1 B2 2'],
		// builds a 4-high black stack on b1 of a 3x3 board
		['carrying more than the board size', ['P A1', 'P C3', 'P B1', 'M A1 B1 1', 'P A1', 'P C1', 'M A1 B1 1', 'M C1 B1 1', 'P C1'], 'M B1 B2 4', 3],
		['moving onto a capstone', [...OPENED, 'P B1', 'P B2 C'], 'M B1 B2 1'],
		['a flat moving onto a wall', [...OPENED, 'P B1', 'P B2 W'], 'M B1 B2 1'],
		['a capstone carrying others onto a wall', [...OPENED, 'P C1', 'P D4', 'P B1 C', 'P D5', 'M B1 C1 1', 'P C2 W'], 'M C1 C2 2'],
		['a diagonal move', [...OPENED, 'P B1'], 'M B1 C2 1'],
		['drops that do not reach the target', [...OPENED, 'P B1'], 'M B1 B3 1'],
		['a square off the board', OPENED, 'P F1'],
		['a second capstone on 5x5', [...OPENED, 'P B1 C', 'P D5'], 'P C1 C'],
		['text that is not a move', OPENED, 'X A1']
	];
	for(const [name, moves, move, size] of cases){
		it(name, () => {
			const g = game(moves, size);
			const before = g.position();
			expect(() => g.play(move)).toThrow(IllegalMove);
			expect(g.position()).toEqual(before);
			expect(g.ply).toBe(moves.length);
		});
	}
});

describe('legal moves the real games may not cover', () => {
	it('a capstone alone flattens a wall', () => {
		const g = game([...OPENED, 'P B1 C', 'P B2 W']);
		g.play('M B1 B2 1');
		expect(g.position()[1 * 5 + 1]).toBe('pC');
	});

	it('a capstone at the end of a spread flattens a wall', () => {
		const g = game([...OPENED, 'P B1', 'P B3 W', 'P C1 C', 'P D5', 'M C1 B1 1', 'P D4']);
		g.play('M B1 B3 1 1');
		expect(g.position().slice(5, 8)).toEqual(['', 'P', 'pC']);
	});

	it('nothing is played after the game ends', () => {
		const g = game(['P E1', 'P E5', 'P A1', 'P D1', 'P A2', 'P D2', 'P A3', 'P D3', 'P A4', 'P D4']);
		expect(g.result).toBe(null);
		g.play('P A5');
		expect(g.result).toBe('R-0');
		expect(() => g.play('P B1')).toThrow(IllegalMove);
	});

	it('komi can turn a flat count into a draw', () => {
		// fills a 3x3 board: white has 4 flats on top, black 3 plus komi
		const fill = ['P A1', 'P C3', 'P A2', 'P C2', 'P B1', 'P B3', 'P B2 W', 'P A3 W', 'P C1'];
		const play = (komi: number) => {
			const g = new TakGame({size: 3, komi});
			fill.forEach((m) => g.play(m));
			return g.result;
		};
		expect(play(0)).toBe('F-0');
		expect(play(2)).toBe('1/2-1/2');
		expect(play(4)).toBe('0-F');
	});
});
