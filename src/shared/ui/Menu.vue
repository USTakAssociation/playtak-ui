<script setup lang="ts">
// A drop-down menu: Bootstrap's markup and looks, without its script. It drops from a button, which
// the toggle slot gets the props for, or from anything else clicked, by toggle(event), as a player's
// name in chat does. The default slot is its items; attributes go to the menu. It opens below, or
// above if there is more room there, never past the window or the scrolling box it sits in, and
// follows what it drops from as the page scrolls. A click anywhere, Esc, another menu or a new window
// size closes it, and the arrow keys step round its items.
import {nextTick, onBeforeUnmount, ref}from 'vue';

defineOptions({inheritAttrs: false});
const {tag = 'div'} = defineProps<{tag?: string}>();

const open = ref(false);
const menu = ref<HTMLElement>();
// what it drops from
let anchor: HTMLElement | null = null;
// the click that opened it, which must not close it again on its way up to the page
let opener: Event | null = null;

// the same thing clicked again closes it; another moves it there
function toggle(event: MouseEvent){
	const from = event.currentTarget as HTMLElement;
	if(open.value && from === anchor){
		close();
		return;
	}
	anchor = from;
	show(event);
	// what cannot take the focus hands it to the menu, so that the keys reach it
	if(document.activeElement !== anchor){nextTick(() => menu.value?.focus());}
}

function show(event: Event | null){
	opener = event;
	open.value = true;
	document.addEventListener('click', outside);
	document.addEventListener('keydown', escape, true);
	// rather than follow what it drops from to wherever the new size puts it
	addEventListener('resize', close);
	// any box scrolling, the page or one inside it; scroll does not bubble, so this listens on the way down
	document.addEventListener('scroll', follow, true);
	nextTick(place);
}

function close(){
	open.value = false;
	document.removeEventListener('click', outside);
	document.removeEventListener('keydown', escape, true);
	removeEventListener('resize', close);
	document.removeEventListener('scroll', follow, true);
	menu.value?.removeAttribute('style');
}

// any other click closes it: an item, elsewhere, another menu's button
function outside(event: MouseEvent){
	if(event !== opener){close();}
}

// Esc closes the menu, and not the dialog around it
function escape(event: KeyboardEvent){
	if(event.key !== 'Escape'){return;}
	event.preventDefault();
	event.stopPropagation();
	close();
	anchor?.focus();
}

// down and up open a button's menu, then step round its items
function step(event: KeyboardEvent){
	if(event.key !== 'ArrowDown' && event.key !== 'ArrowUp'){return;}
	event.preventDefault();
	// Bootstrap's script, while it is still on the page, steps any .dropdown-menu its own way
	event.stopPropagation();
	if(!open.value){
		anchor = (event.currentTarget as HTMLElement).querySelector('.dropdown-toggle');
		if(anchor){show(null);}
		return;
	}
	const items = [...menu.value!.querySelectorAll<HTMLElement>('.dropdown-item:not(.disabled):not(:disabled)')].filter((item) => item.offsetParent);
	const at = items.indexOf(document.activeElement as HTMLElement);
	const down = event.key === 'ArrowDown';
	const next = at < 0 ? (down ? 0 : items.length - 1) : (at + (down ? 1 : -1) + items.length) % items.length;
	items[next]?.focus();
}

const clamp = (value: number, least: number, most: number) => Math.max(least, Math.min(value, most));

// the window, or the part of it the scrolling box the menu sits in takes up
function room(box: HTMLElement){
	const {clientWidth: width, clientHeight: height}= document.documentElement;
	let edges = {top: 0, left: 0, bottom: height, right: width};
	for(let parent = box.parentElement; parent && parent !== document.body; parent = parent.parentElement){
		const {overflowX, overflowY}= getComputedStyle(parent);
		if(overflowX === 'visible' && overflowY === 'visible'){continue;}
		const at = parent.getBoundingClientRect();
		edges = {
			top: Math.max(0, at.top), left: Math.max(0, at.left),
			bottom: Math.min(height, at.top + parent.clientTop + parent.clientHeight),
			right: Math.min(width, at.left + parent.clientLeft + parent.clientWidth)
		};
		break;
	}
	return edges;
}

// scrolling the menu's own list leaves it where it is
function follow(event: Event){
	if(event.target !== menu.value){place();}
}

function place(){
	const box = menu.value;
	if(!box || !anchor){return;}
	const at = anchor.getBoundingClientRect();
	const gap = parseFloat(getComputedStyle(box).marginTop) || 0;
	const edges = room(box);
	// where top and left of 0 put it, margin and all, whatever it is placed against
	box.style.top = box.style.left = '0px';
	const origin = box.getBoundingClientRect();
	const below = edges.bottom - at.bottom - gap;
	const above = at.top - gap - edges.top;
	const top = below >= box.offsetHeight || below >= above ? at.bottom + gap : at.top - gap - box.offsetHeight;
	box.style.top = `${clamp(top, edges.top, edges.bottom - box.offsetHeight) - origin.top}px`;
	box.style.left = `${clamp(at.left, edges.left, edges.right - box.offsetWidth) - origin.left}px`;
}

onBeforeUnmount(close);
defineExpose({toggle, close});
</script>

<template>
	<div class="dropdown" :class="{show: open}" @keydown="step">
		<slot name="toggle" v-bind="{'aria-haspopup': true, 'aria-expanded': open, onClick: toggle}" />
		<component :is="tag" ref="menu" v-bind="$attrs" class="dropdown-menu" :class="{show: open}" tabindex="-1">
			<slot />
		</component>
	</div>
</template>

<style scoped>
/* it takes the focus only to hand it to an item */
.dropdown-menu:focus{
	outline: none;
}
</style>
