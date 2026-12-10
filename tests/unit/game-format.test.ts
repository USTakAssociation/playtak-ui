import {describe, expect, it}from 'vitest';
import {clockText, extraTimeText, incrementText, komiText, moveRows, ptnMoves}from '../../src/features/game/format.ts';

describe('the game panel writes', () => {
	it('clocks as m:ss from a minute up, else seconds and tenths', () => {
		expect(clockText(912340)).toEqual({main: '15:13'});
		expect(clockText(60000)).toEqual({main: '1:00'});
		expect(clockText(59900)).toEqual({main: '59.', tenths: '9'});
		expect(clockText(9050)).toEqual({main: '09.', tenths: '1'});
		expect(clockText(-5)).toEqual({main: '00.', tenths: '0'});
	});

	it('komi in half flats', () => {
		expect([1, 2, 3, 4].map(komiText)).toEqual(['+½', '+1', '+1½', '+2']);
	});

	it('increments scaling or fixed', () => {
		expect([incrementText(1, true), incrementText(2, true)]).toEqual(['+n', '+2n']);
		expect([incrementText(5, false), incrementText(15, false), incrementText(90, false)]).toEqual(['+:05', '+:15', '+1:30']);
	});

	it('extra time in minutes, or seconds when not whole minutes', () => {
		expect(extraTimeText({triggerMove: 20, timeAmount: 300})).toBe('20/+5');
		expect(extraTimeText({triggerMove: 40, timeAmount: 610})).toBe('40/+610s');
	});
});

describe('the move list', () => {
	const plies = (from: number, ...texts: string[]) => texts.map((text, i) => ({ply: from + i, text}));

	it('puts white\'s ply on the left, black\'s on the right, a row per move', () => {
		expect(moveRows(plies(0, 'a1', 'e5', 'b1')).map((r) => [r.number, r.white?.text, r.black?.text])).toEqual([[1, 'a1', 'e5'], [2, 'b1', undefined]]);
		expect(moveRows(plies(1, 'load', 'a1')).map((r) => [r.number, r.white?.text, r.black?.text])).toEqual([[1, undefined, 'load'], [2, 'a1', undefined]]);
	});

	it('writes the PTN moves as the list reads, with the result', () => {
		expect(ptnMoves(plies(0, 'a1', 'e5', 'b1'), '0-R')).toBe('1. a1 e5\r\n2. b1\r\n0-R\r\n');
		expect(ptnMoves(plies(1, 'load'), '')).toBe('1. -- load\r\n');
		expect(ptnMoves(plies(4, 'load'), '')).toBe('3. load\r\n');
		expect(ptnMoves([], '')).toBe('');
	});
});
