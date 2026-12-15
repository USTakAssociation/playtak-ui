import {describe, expect, it}from 'vitest';
import {links, type TakEvent}from '../../src/features/landing/events.ts';

describe('an event\'s links', () => {
	it('keeps web links only: the API\'s text goes into href', () => {
		const event = {details: 'https://example.com/d', registration: 'javascript:alert(1)', standings: ' JavaScript:alert(1)'} as TakEvent;
		expect(links(event)).toEqual([['Details', 'https://example.com/d']]);
		expect(links({standings: 'HTTP://example.com/s'} as TakEvent)).toEqual([['Standings', 'HTTP://example.com/s']]);
	});
});
