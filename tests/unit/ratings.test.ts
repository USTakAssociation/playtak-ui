import {describe, expect, it}from 'vitest';
import {apiUrl}from '../../src/shared/api.ts';
import {searchQuery}from '../../src/features/ratings/api.ts';

describe('the API\'s address', () => {
	it('is port 9998 of a local or LAN host, else api. in front of the site\'s domain', () => {
		const at = (host: string) => apiUrl({host, hostname: host.split(':')[0]});
		expect(['localhost:5173', '127.0.0.1:3100', '192.168.1.20:5173', 'playtak.com', 'www.playtak.com', 'beta.playtak.com'].map(at)).toEqual([
			'http://localhost:9998', 'http://127.0.0.1:9998', 'http://192.168.1.20:9998',
			'https://api.playtak.com', 'https://api.playtak.com', 'https://api.beta.playtak.com'
		]);
	});
});

describe('the ratings search', () => {
	it('matches anywhere, ignoring case, while the API\'s 20 characters allow; longer text goes as typed', () => {
		expect(searchQuery('  bcr ')).toBe('%bcr%');
		expect(searchQuery('')).toBe('');
		expect(searchQuery('   ')).toBe('');
		expect(searchQuery('a'.repeat(18))).toBe(`%${'a'.repeat(18)}%`);
		expect(searchQuery('a'.repeat(19))).toBe('a'.repeat(19));
	});
});
