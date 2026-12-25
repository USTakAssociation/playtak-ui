// Saves text as a file. A blob link in the page, not a data: URL, which phones' browsers refuse to open;
// octet-stream so they keep the name (a .ptn, not .ptn.txt) rather than show it. Freed once the save has begun.
export function saveFile(name: string, text: string, type = 'application/octet-stream'): void{
	const link = document.createElement('a');
	link.href = URL.createObjectURL(new Blob([text], {type}));
	link.download = name;
	link.hidden = true;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
