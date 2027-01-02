// @vitest-environment happy-dom
import {describe, expect, it}from 'vitest';
import {inlineMarkdown, messageHtml}from '../../src/features/chat/markdown.ts';

// A message is escaped first, so the only markup in the output is what the formatting writes. Bare URLs used to
// be linked after [text](url) links, and a link's URL could hold spaces, so a second URL inside a link's URL got
// its own <a href=" written into the first link's href. That ended the href early, and the rest of the message
// became attributes of the link, like an onmouseover that runs for everyone who sees it.

const TAGS = new Set(['A', 'STRONG', 'EM', 'U', 'DEL', 'CODE', 'BR', 'SPAN']);
const LINK_ATTRIBUTES = ['href', 'rel', 'target'];

// the output as a browser parses it: only the tags the formatting writes, and links with only their own attributes
function parse(html: string){
	const body = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
	for(const element of body.querySelectorAll('*')){
		expect(TAGS.has(element.tagName), `<${element.tagName.toLowerCase()}> in ${html}`).toBe(true);
		const names = element.getAttributeNames().sort();
		if(element.tagName === 'A'){
			expect(names, html).toEqual(LINK_ATTRIBUTES);
			expect(element.getAttribute('href'), html).toMatch(/^https?:\/\/\S+$/);
		}
		else if(element.tagName === 'SPAN'){
			expect(names, html).toEqual(['class']);
		}
		else{
			expect(names, html).toEqual([]);
		}
	}
	return body;
}

describe('chat formatting, as a browser parses it', () => {
	it('keeps a second URL in a link\'s URL from adding attributes to the link', () => {
		const body = parse(inlineMarkdown("[a](https://x.com/ https://x/onmouseover=location='javascript:alert\\x281\\x29'//)"));
		expect([...body.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
			'https://x.com/', "https://x/onmouseover=location='javascript:alert\\x281\\x29'//"
		]);
	});

	it('writes no link whose URL holds a space, a quote or another link', () => {
		for(const text of [
			'[a](https://x.com/ https://y.com)',
			'[https://a.com](https://b.com)',
			'(https://a.com https://b.com)',
			'[a](https://x.com/"onmouseover="alert(1))',
			'**[a](https://x.com/**)** https://y.com/__u__'
		]){
			parse(inlineMarkdown(text));
		}
	});

	it('picks out your name only outside the links\' markup', () => {
		for(const text of ['[a](https://x.com/bob)', 'bob: [bob](https://x.com/bob)', '[a](https://x.com/ https://x/bob)']){
			parse(messageHtml(text, 'bob'));
		}
		const body = parse(messageHtml('hi bob, [bob](https://x.com/bob)', 'bob'));
		expect(body.querySelector('a')?.getAttribute('href')).toBe('https://x.com/bob');
	});

	it('still links [text](url) and bare URLs', () => {
		expect(inlineMarkdown('[PlayTak](https://playtak.com)')).toBe('<a href="https://playtak.com" target="_blank" rel="noopener">PlayTak</a>');
		expect(inlineMarkdown('see https://playtak.com now')).toBe('see <a href="https://playtak.com" target="_blank" rel="noopener">https://playtak.com</a> now');
		expect(inlineMarkdown('(https://playtak.com)')).toBe('(<a href="https://playtak.com" target="_blank" rel="noopener">https://playtak.com</a>)');
		expect(inlineMarkdown('[a](https://a.com) and https://b.com')).toBe('<a href="https://a.com" target="_blank" rel="noopener">a</a> and <a href="https://b.com" target="_blank" rel="noopener">https://b.com</a>');
	});
});
