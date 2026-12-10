import {describe, expect, it}from 'vitest';
import {clockText, extraTimeText, incrementText, komiText}from '../../src/features/game/format.ts';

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
