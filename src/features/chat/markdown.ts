// Chat formatting: **bold**, *italic*, __underline__, ~~strike~~, `code`, [links](url), bare URLs.
// Text is escaped first, so messages can't inject markup.

export function escapeHtml(text: string): string{
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

export function inlineMarkdown(text: string): string{
	if(!text){return '';}
	return escapeHtml(text)
		.replace(/`([^`]+)`/g, '<code>$1</code>')
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/\*(.+?)\*/g, '<em>$1</em>')
		.replace(/__(.+?)__/g, '<u>$1</u>')
		.replace(/~~(.+?)~~/g, '<del>$1</del>')
		// [text](url) and bare URLs, in one pass so a link's markup is never scanned again, and with no whitespace
		// in a link's URL: otherwise a second URL in a link's URL gets its own <a href=", which ends the first's
		// href early and lets the rest of the message add attributes (like onmouseover) to the link
		.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, text, url, before, bare) => url
			? `<a href="${url}" target="_blank" rel="noopener">${text}</a>`
			: `${before}<a href="${bare}" target="_blank" rel="noopener">${bare}</a>`)
		.replace(/\n/g, '<br>');
}

// A formatted message with your name highlighted, unless it appears only in a link (which writes the
// address twice, so the counts differ).
export function messageHtml(text: string, myName: string): string{
	const html = inlineMarkdown(text);
	if(!myName){return html;}
	const count = (s: string) => s.split(myName).length - 1;
	if(count(text) !== count(html) || !html.includes(myName)){return html;}
	const name = myName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const word = new RegExp(`(^|[^\\w\\d])(${name})(?=$|[^\\w\\d])`, 'g');
	// only in the text between tags, never inside a tag's attributes
	return html.replace(/(<(?:[^>"]|"[^"]*")*>)|[^<]+/g, (part, tag) => tag ?? part.replace(word, '$1<span class="chatmyname">$2</span>'));
}
