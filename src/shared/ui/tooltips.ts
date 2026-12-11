// The help texts: an element with data-toggle="tooltip" shows its title in a tooltip while hovered,
// in Bootstrap's markup and looks, placed as its script placed them: on the side data-placement asks
// for (top when it does not say), the opposite one when that has no room, or for "auto" the side with
// the most room; against the element, its arrow at the element's middle, inside the box it scrolls
// in. One inside a dialog goes in the dialog, which sits above the whole page. One listener on the
// page serves them all, so what is drawn later needs nothing done. The Help texts setting turns them
// off, and the browser's own tooltip never shows in their place.
import {useSettingsStore}from '../../features/settings/store.ts';
import {isMobileUserAgent}from '../../features/settings/styles.ts';
import {clamp, room}from './place.ts';

type Side = 'top' | 'right' | 'bottom' | 'left';
type Rect = {left: number; top: number; width: number; height: number; right: number; bottom: number};
const OPPOSITE: Record<Side, Side> = {top: 'bottom', right: 'left', bottom: 'top', left: 'right'};
// how far from the window's and the box's edges, as Popper kept them
const PAD = 5;
// Bootstrap's fade
const FADE = 150;

// the element hovered, the title taken from it, and its tooltip if one shows
let shown: {el: HTMLElement; title: string; tip: HTMLElement | null} | null = null;
let made = 0;

function wanted(){
	return useSettingsStore().values.hoverText ?? !isMobileUserAgent();
}

function show(el: HTMLElement){
	const title = el.getAttribute('title') ?? '';
	// kept off while hovered, so the browser does not show it too
	el.removeAttribute('title');
	shown = {el, title, tip: null};
	if(!title || !wanted()){return;}
	const tip = document.createElement('div');
	tip.className = 'tooltip fade';
	tip.id = `tooltip${++made}`;
	tip.setAttribute('role', 'tooltip');
	tip.innerHTML = '<div class="arrow"></div><div class="tooltip-inner"></div>';
	const inner = tip.querySelector<HTMLElement>('.tooltip-inner')!;
	if(el.dataset.html === 'true'){inner.innerHTML = title;}
	else{inner.textContent = title;}
	(el.closest('dialog') ?? document.body).append(tip);
	el.setAttribute('aria-describedby', tip.id);
	place(el, tip, el.dataset.placement || 'top');
	// drawn once without show, so that it fades in
	void tip.offsetWidth;
	tip.classList.add('show');
	shown.tip = tip;
}

function hide(){
	if(!shown){return;}
	const {el, title, tip}= shown;
	shown = null;
	// unless it was given a new one meanwhile
	if(!el.hasAttribute('title')){el.setAttribute('title', title);}
	if(!tip){return;}
	el.removeAttribute('aria-describedby');
	tip.classList.remove('show');
	setTimeout(() => tip.remove(), FADE);
}

// The side the most room is on, as Popper chose for "auto": of those the tooltip fits, the largest.
function roomiest(at: Rect, width: number, height: number): Side{
	const {clientWidth: w, clientHeight: h}= document.documentElement;
	const sides: [Side, number, number][] = [
		['top', w - 2 * PAD, at.top - PAD],
		['right', w - PAD - at.right, h - 2 * PAD],
		['bottom', w - 2 * PAD, h - PAD - at.bottom],
		['left', at.left - PAD, h - 2 * PAD]
	];
	const byArea = sides.sort((a, b) => b[1] * b[2] - a[1] * a[2]);
	return (byArea.find(([, x, y]) => x >= width && y >= height) ?? byArea[0])[0];
}

// Popper's rounding across: a pixel left first when the element's and the tooltip's widths are both
// odd, then down when, above or below, their widths differ in parity, else to the nearest
function popperRound(element: number, tooltip: number, beside: boolean){
	const [a, b] = [Math.round(element) % 2, Math.round(tooltip) % 2];
	return (x: number) => (beside || a === b ? Math.round : Math.floor)(a && b ? x - 1 : x);
}

// whether the tooltip, on that side, would run off the window
function overflows(side: Side, at: Rect, width: number, height: number){
	const {clientWidth: w, clientHeight: h}= document.documentElement;
	return side === 'top' ? at.top - height < PAD
		: side === 'bottom' ? at.bottom + height > h - PAD
			: side === 'left' ? at.left - width < PAD
				: at.right + width > w - PAD;
}

function place(el: HTMLElement, tip: HTMLElement, asked: string){
	// the element as Popper measured it: its box, less a scrollbar if it has one
	const box = el.getBoundingClientRect();
	const style = getComputedStyle(el);
	const across0 = el.offsetWidth - (el.clientWidth || box.width) - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
	const down0 = el.offsetHeight - (el.clientHeight || box.height) - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth);
	const [width0, height0] = across0 || down0 ? [box.width - across0, box.height - down0] : [box.width, box.height];
	const at = {left: box.left, top: box.top, width: width0, height: height0, right: box.left + width0, bottom: box.top + height0};
	const auto = asked === 'auto';
	// measured before it has a side, as Popper did
	// whole pixels, as Popper measured it
	const size = () => ({width: tip.offsetWidth, height: tip.offsetHeight});
	let side: Side = auto ? roomiest(at, size().width, size().height) : asked as Side;
	const sided = (s: Side) => {
		// "auto" keeps its class and says the side in x-placement, which Bootstrap's styles read
		tip.className = `tooltip fade bs-tooltip-${auto ? 'auto' : s}`;
		tip.setAttribute('x-placement', s);
	};
	sided(side);
	if(!auto && overflows(side, at, size().width, size().height)){
		side = OPPOSITE[side];
		sided(side);
	}

	const {width, height}= size();
	const across = side === 'top' || side === 'bottom';
	// worked out against what it is placed in, as Popper did, so that it rounds the same
	tip.style.top = tip.style.left = '0px';
	const origin = tip.getBoundingClientRect();
	const ref = {left: at.left - origin.left, top: at.top - origin.top, width: at.width, height: at.height};
	const edges = room(el, true);
	let x = side === 'left' ? ref.left - width : side === 'right' ? ref.left + ref.width : ref.left + ref.width / 2 - width / 2;
	let y = side === 'top' ? ref.top - height : side === 'bottom' ? ref.top + ref.height : ref.top + ref.height / 2 - height / 2;
	if(across){x = clamp(x, edges.left - origin.left + PAD, edges.right - origin.left - PAD - width);}
	else{y = clamp(y, edges.top - origin.top + PAD, edges.bottom - origin.top - PAD - height);}
	tip.style.left = `${popperRound(ref.width, width, !across)(x)}px`;
	tip.style.top = `${Math.round(y)}px`;

	// the arrow at the element's middle, as near as the tooltip allows
	const arrow = tip.querySelector<HTMLElement>('.arrow')!;
	if(across){arrow.style.left = `${Math.round(clamp(ref.left + ref.width / 2 - arrow.offsetWidth / 2 - x, 0, width - arrow.offsetWidth))}px`;}
	else{arrow.style.top = `${Math.round(clamp(ref.top + ref.height / 2 - arrow.offsetHeight / 2 - y, 0, height - arrow.offsetHeight))}px`;}
}

export function installTooltips(){
	document.addEventListener('mouseover', (event) => {
		const el = (event.target as Element).closest?.<HTMLElement>('[data-toggle="tooltip"]') ?? null;
		if(el === shown?.el){return;}
		hide();
		if(el){show(el);}
	});
	document.addEventListener('mouseout', (event) => {
		if(shown && !shown.el.contains(event.relatedTarget as Node)){hide();}
	});
}
