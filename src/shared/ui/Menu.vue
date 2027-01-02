<script setup lang="ts">
// A drop-down menu in Bootstrap's markup, no script. Opens from its toggle slot or toggle(event), below or
// above (whichever has room), and follows its anchor on scroll. Outside clicks, Esc, another menu or a
// resize close it; arrow keys move through items.
import {nextTick, onBeforeUnmount, ref, useTemplateRef}from 'vue';
import {clamp, moveTo, room}from './place.ts';

defineOptions({inheritAttrs: false});
const {tag = 'div'} = defineProps<{tag?: string}>();

const open = ref(false);
const menu = useTemplateRef<HTMLElement>('menu');
// what it drops from
let anchor: HTMLElement | null = null;
// the opening click, so it doesn't close the menu on its way up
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
	// unfocusable targets hand focus to the menu, so keys reach it
	if(document.activeElement !== anchor){nextTick(() => menu.value?.focus());}
}

function show(event: Event | null){
	opener = event;
	open.value = true;
	document.addEventListener('click', outside);
	document.addEventListener('keydown', escape, true);
	// rather than follow what it drops from to wherever the new size puts it
	addEventListener('resize', close);
	// scroll doesn't bubble: capture it from any scrolling box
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
	const below = edges.bottom - at.bottom - gap;
	const above = at.top - gap - edges.top;
	const top = below >= box.offsetHeight || below >= above ? at.bottom + gap : at.top - gap - box.offsetHeight;
	moveTo(box, clamp(at.left, edges.left, edges.right - box.offsetWidth), clamp(top, edges.top, edges.bottom - box.offsetHeight));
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
