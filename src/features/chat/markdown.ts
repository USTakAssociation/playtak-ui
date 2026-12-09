// Chat's inline formatting: **bold**, *italic*, __underline__, ~~strikethrough~~, `code`,
// [links](url) and bare URLs. The text is escaped first, so a message cannot inject markup.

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
		.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
		// bare URLs, not those already inside a link
		.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
		.replace(/\n/g, '<br>');
}

// A message as chat shows it: formatted, with your own name picked out, unless the name only
// shows up inside a link (formatting a link writes the address twice, so the counts differ).
export function messageHtml(text: string, myName: string): string{
	const html = inlineMarkdown(text);
	if(!myName){return html;}
	const count = (s: string) => s.split(myName).length - 1;
	if(count(text) !== count(html) || !html.includes(myName)){return html;}
	const name = myName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return html.replace(new RegExp(`(^|[^\\w\\d])(${name})(?=$|[^\\w\\d])`, 'g'), '$1<span class="chatmyname">$2</span>');
}
