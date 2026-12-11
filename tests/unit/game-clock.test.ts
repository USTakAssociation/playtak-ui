import {afterEach, beforeEach, describe, expect, it, vi}from 'vitest';
import {createPinia, setActivePinia}from 'pinia';
import {useGameStore}from '../../src/features/game/store.ts';

let game: ReturnType<typeof useGameStore>;

beforeEach(() => {
	vi.useFakeTimers();
	setActivePinia(createPinia());
	game = useGameStore();
	game.data.is_scratch = false;
	game.data.my_color = 'black';
});
afterEach(() => {
	game.stopClock();
	vi.useRealTimers();
});

describe('the clocks', () => {
	it('stand still before the first move', () => {
		game.clockFromServer(600000, 600000);
		vi.advanceTimersByTime(5000);
		expect(game.clocks).toEqual({white: 600000, black: 600000});
	});

	it('count down the side to move from the server\'s last Time', () => {
		game.data.move_count = 1;
		game.clockFromServer(600000, 590000);
		vi.advanceTimersByTime(2000);
		expect(game.clocks.white).toBe(600000);
		expect(game.clocks.black).toBeCloseTo(588000, -2);
	});

	it('stop at zero, and when stopped, and at the end', () => {
		game.data.move_count = 2;
		game.clockFromServer(500, 1000);
		vi.advanceTimersByTime(3000);
		expect(game.clocks.white).toBe(0);
		expect(game.hurry.white).toBe(true);

		game.clockFromServer(5000, 1000);
		game.stopClock();
		vi.advanceTimersByTime(1000);
		expect(game.clocks.white).toBe(5000);

		game.data.is_game_end = true;
		game.clockFromServer(4000, 1000);
		vi.advanceTimersByTime(1000);
		expect(game.clocks.white).toBe(4000);
	});

	it('say whose move it is', () => {
		game.data.move_count = 1;
		expect(game.myMove).toBe(true);
		game.data.observing = true;
		expect(game.myMove).toBe(false);
		game.data.is_scratch = true;
		expect(game.myMove).toBe(true);
	});
});
