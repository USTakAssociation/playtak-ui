// Lightweight inline markdown renderer for chat messages.
// Supports: **bold**, *italic*, __underline__, ~~strikethrough~~, `code`, [links](url), bare URLs

function escapeHtml(str){
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function inlineMarkdown(text){
	if(!text){return "";}

	let html = escapeHtml(text);

	// `code`
	html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

	// **bold**
	html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

	// *italic*
	html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

	// __underline__
	html = html.replace(/__(.+?)__/g, "<u>$1</u>");

	// ~~strikethrough~~
	html = html.replace(/~~(.+?)~~/g, "<del>$1</del>");

	// [text](url) and bare URLs, in one pass so a link's markup is never scanned again, and with no whitespace in
	// a link's URL: otherwise a second URL in a link's URL gets its own <a href=", which ends the first's href
	// early and lets the rest of the message add attributes (like onmouseover) to the link.
	html = html.replace(
		/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(^|[\s(])(https?:\/\/[^\s<)]+)/g,
		(match, text, url, before, bare) => url
			? '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>'
			: before + '<a href="' + bare + '" target="_blank" rel="noopener">' + bare + '</a>'
	);

	// Newlines
	html = html.replace(/\n/g, "<br>");

	return html;
}
