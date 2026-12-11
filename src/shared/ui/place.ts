// Where something drawn over the page, a menu or a tooltip, has room, and putting it there.

export const clamp = (value: number, least: number, most: number) => Math.max(least, Math.min(value, most));

export interface Edges{
	top: number;
	left: number;
	bottom: number;
	right: number;
}

// The window, or the part of it taken by the nearest box around el that keeps its contents in:
// by default one that scrolls or clips, or, with scrolls only, one that scrolls.
export function room(el: Element, scrollsOnly = false): Edges{
	const {clientWidth: width, clientHeight: height}= document.documentElement;
	const keeps = scrollsOnly ? /auto|scroll|overlay/ : /auto|scroll|overlay|hidden|clip/;
	for(let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement){
		const {overflowX, overflowY}= getComputedStyle(parent);
		if(!keeps.test(overflowX + overflowY)){continue;}
		const at = parent.getBoundingClientRect();
		return {
			top: Math.max(0, at.top), left: Math.max(0, at.left),
			bottom: Math.min(height, at.top + parent.clientTop + parent.clientHeight),
			right: Math.min(width, at.left + parent.clientLeft + parent.clientWidth)
		};
	}
	return {top: 0, left: 0, bottom: height, right: width};
}

// Puts box, positioned absolutely against whatever it is, with its top left corner at (x, y) on
// screen, to whole pixels.
export function moveTo(box: HTMLElement, x: number, y: number){
	box.style.top = box.style.left = '0px';
	// where 0 puts it, margins and all
	const origin = box.getBoundingClientRect();
	box.style.top = `${Math.round(y - origin.top)}px`;
	box.style.left = `${Math.round(x - origin.left)}px`;
}
