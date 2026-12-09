// Formatting shortcuts in the chat box, as on Discord: Ctrl (or Cmd) with B bold, I italic,
// U underline, E code, Shift+X strikethrough; pasting a URL over selected text makes a link.

const marks: Record<string, string> = {b: '**', i: '*', u: '__', e: '`'};

export function onFormatKey(e: KeyboardEvent){
	if(!e.ctrlKey && !e.metaKey){return;}
	const key = e.key.toLowerCase();
	const mark = e.shiftKey ? (key === 'x' ? '~~' : undefined) : marks[key];
	if(!mark){return;}
	e.preventDefault();
	wrap(e.target as HTMLInputElement, mark);
}

export function onPasteLink(e: ClipboardEvent){
	const box = e.target as HTMLInputElement;
	const selected = box.value.substring(box.selectionStart ?? 0, box.selectionEnd ?? 0);
	const url = e.clipboardData?.getData('text').trim() ?? '';
	if(!selected || !/^https?:\/\/\S+$/.test(url)){return;}
	e.preventDefault();
	replace(box, `[${selected}](${url})`);
}

// marks around the selection, keeping it selected; with nothing selected, the caret goes between them
function wrap(box: HTMLInputElement, mark: string){
	const start = box.selectionStart ?? 0, end = box.selectionEnd ?? 0;
	box.value = box.value.substring(0, start) + mark + box.value.substring(start, end) + mark + box.value.substring(end);
	box.setSelectionRange(start + mark.length, end + mark.length);
	box.focus();
}

function replace(box: HTMLInputElement, text: string){
	const start = box.selectionStart ?? 0;
	box.value = box.value.substring(0, start) + text + box.value.substring(box.selectionEnd ?? 0);
	box.setSelectionRange(start + text.length, start + text.length);
	box.focus();
}
