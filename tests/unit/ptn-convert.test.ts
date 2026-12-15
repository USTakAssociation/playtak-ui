// Converting moves between PTN and the server's notation, and reading a TPS position.
import {describe, it, expect}from 'vitest';
import {fromPTN, parseTPS, toPTN}from '../../src/shared/ptn/ptn.ts';

const PAIRS: [string, string][] = [
	['P A1', 'a1'],
	['P C3 W', 'Sc3'],
	['P D4 C', 'Cd4'],
	['M A1 A2 1', 'a1+'],
	['M C3 F3 1 1 1', '3c3>111'],
	['M D4 D2 2 1', '3d4-21'],
	['M E5 E4 3', '3e5-'],
	['M B2 A2 2', '2b2<']
];

describe('toPTN and fromPTN', () => {
	it('convert each kind of ply both ways', () => {
		for(const [server, ptn] of PAIRS){
			expect(toPTN(server)).toBe(ptn);
			expect(fromPTN(ptn)).toBe(server);
		}
	});

	it('convert a whole game: commas for the server, spaces for PTN', () => {
		expect(toPTN('P A1,P E5,M A1 A2 1')).toBe('a1 e5 a1+');
		expect(fromPTN('a1 e5 a1+')).toBe('P A1,P E5,M A1 A2 1');
	});

	it('fromPTN refuses what is not a ply', () => {
		expect(() => fromPTN('zz')).toThrow('Invalid PTN format');
	});
});

describe('parseTPS', () => {
	it('reads the grid from the top rank down, rank 1 first', () => {
		expect(parseTPS('x3/x,2,x/1,x2 2 3')).toEqual({grid: [['1', 'X', 'X'], ['X', '2', 'X'], ['X', 'X', 'X']], player: 2, linenum: 3, size: 3});
	});

	it('takes "-" for "/", as in a URL', () => {
		expect(parseTPS('x3-x3-x3 1 1').grid).toEqual(parseTPS('x3/x3/x3 1 1').grid);
	});

	it('says what is wrong', () => {
		expect(parseTPS('nonsense').error).toBe('Invalid TPS notation');
		expect(parseTPS('x3/x3 1 1').error).toBe('Invalid TPS notation');
		expect(parseTPS('x2,3/x3/x3 1 1').error).toBe('Invalid TPS notation');
	});
});
