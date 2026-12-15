/**
 * Tests for inlineMarkdown, the chat's formatting.
 *
 * A message is escaped first, so the only markup in the output is what the renderer writes. It used to link
 * bare URLs after [text](url) links, and a link's URL could hold spaces, so a second URL inside a link's URL
 * got its own <a href=" written into the first link's href. That ended the href early, and the rest of the
 * message became attributes of the link, like an onmouseover that runs for everyone who sees it.
 */

import {describe, it, expect}from 'vitest';
import {readFileSync}from 'fs';
import {fileURLToPath}from 'url';
import path from 'path';

// inline-markdown.js is a plain script of globals rather than a module, so evaluate it and pull the function out
const here = path.dirname(fileURLToPath(import.meta.url));
const source = readFileSync(path.join(here, '..', '..', 'src', 'js', 'inline-markdown.js'), 'utf8');
const inlineMarkdown = new Function(source + '\nreturn inlineMarkdown;')();

// The output's tags, read the way an HTML parser reads them: every < starts a tag that runs to the next >
// outside quotes. Text between tags is left out.
function tags(html){
	return html.match(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g) ?? [];
}
// inside the quotes nothing but a quote can end the href; a tag there (from **bold** around a link) is just text
const LINK = /^<a href="https?:\/\/[^"\s]*" target="_blank" rel="noopener">$/;
const PLAIN = /^<\/?(strong|em|u|del|code)>$|^<\/a>$|^<br>$/;
// every tag is one the renderer means to write, and no quote is left outside one to start an attribute
function expectSafe(html){
	for(const tag of tags(html)){
		expect(tag, html).toMatch(new RegExp(LINK.source + '|' + PLAIN.source));
	}
	expect(html.replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, ''), html).not.toMatch(/["<>]/);
}

describe('inlineMarkdown', () => {
	it('keeps a second URL in a link\'s URL from adding attributes to the link', () => {
		const attack = "[a](https://x.com/ https://x/onmouseover=location='javascript:alert\\x281\\x29'//)";
		const html = inlineMarkdown(attack);
		expectSafe(html);
		expect(tags(html).filter((tag) => tag.startsWith('<a ')), html).toHaveLength(2);
	});

	it('writes no link whose URL holds a space or another link', () => {
		for(const text of [
			'[a](https://x.com/ https://y.com)',
			'[https://a.com](https://b.com)',
			'(https://a.com https://b.com)',
			'[a](https://x.com/"onmouseover="alert(1))',
			'**[a](https://x.com/**)** https://y.com/__u__'
		]){
			expectSafe(inlineMarkdown(text));
		}
	});

	it('still links [text](url) and bare URLs', () => {
		expect(inlineMarkdown('[PlayTak](https://playtak.com)')).toBe('<a href="https://playtak.com" target="_blank" rel="noopener">PlayTak</a>');
		expect(inlineMarkdown('see https://playtak.com now')).toBe('see <a href="https://playtak.com" target="_blank" rel="noopener">https://playtak.com</a> now');
		expect(inlineMarkdown('(https://playtak.com)')).toBe('(<a href="https://playtak.com" target="_blank" rel="noopener">https://playtak.com</a>)');
		expect(inlineMarkdown('[a](https://a.com) and https://b.com')).toBe('<a href="https://a.com" target="_blank" rel="noopener">a</a> and <a href="https://b.com" target="_blank" rel="noopener">https://b.com</a>');
	});

	it('escapes markup and formats the rest', () => {
		expect(inlineMarkdown('<b onclick="x">**hi**</b>')).toBe('&lt;b onclick=&quot;x&quot;&gt;<strong>hi</strong>&lt;/b&gt;');
	});
});
