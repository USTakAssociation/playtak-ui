<script setup lang="ts">
// A menu opened at a point, such as where a name was clicked. It stays on screen, takes the
// focus, moves with the arrow keys, and closes on a choice, on Escape or on a click elsewhere.
import {nextTick, onBeforeUnmount, onMounted, ref}from 'vue';

export interface MenuItem{
	label: string;
	action: () => void;
}

const props = defineProps<{items: MenuItem[]; x: number; y: number}>();
const emit = defineEmits<{close: []}>();

const menu = ref<HTMLUListElement>();
const left = ref(props.x);
const top = ref(props.y);

function choose(item: MenuItem){
	emit('close');
	item.action();
}

function onKey(e: KeyboardEvent){
	const buttons = [...menu.value?.querySelectorAll('button') ?? []];
	const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
	if(e.key === 'Escape'){emit('close');}
	// from the list itself (nothing chosen yet) down goes to the first item and up to the last
	else if(e.key === 'ArrowDown'){buttons[(at + 1) % buttons.length]?.focus();}
	else if(e.key === 'ArrowUp'){buttons[(at - 1 + buttons.length) % buttons.length]?.focus();}
	else{return;}
	e.preventDefault();
}

function onPointerDown(e: PointerEvent){
	if(!menu.value?.contains(e.target as Node)){emit('close');}
}

onMounted(async() => {
	await nextTick();
	const box = menu.value!.getBoundingClientRect();
	// flip to the other side of the point rather than run off the screen
	if(left.value + box.width > innerWidth){left.value = Math.max(0, left.value - box.width);}
	if(top.value + box.height > innerHeight){top.value = Math.max(0, top.value - box.height);}
	// the list takes the focus, not an item, so nothing looks chosen until a key or the pointer says so
	menu.value!.focus();
	document.addEventListener('pointerdown', onPointerDown, true);
});
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown, true));
</script>

<template>
	<Teleport to="body">
		<ul ref="menu" class="app-menu" role="menu" tabindex="-1" :style="{left: `${left}px`, top: `${top}px`}" @keydown="onKey">
			<li v-for="item in items" :key="item.label" role="none">
				<button type="button" role="menuitem" @click="choose(item)">{{ item.label }}</button>
			</li>
		</ul>
	</Teleport>
</template>

<style scoped>
/* today's chat menu: light in both themes */
.app-menu{
	position: fixed;
	z-index: 1040;
	min-width: 13em;
	max-width: 26em;
	/* a little off the point, as the old menu sat */
	margin: .3em;
	padding: .25em 0;
	font-family: var(--font-family);
	font-size: var(--font-size);
	line-height: var(--line-height);
	list-style: none;
	background: #fff;
	border: 1px solid #bebebe;
	border-radius: .2em;
	box-shadow: 0 2px 5px rgba(0, 0, 0, .5);
	outline: none;
}
button{
	display: block;
	width: 100%;
	padding: .2em 2em;
	font: inherit;
	text-align: left;
	color: #2f2f2f;
	background-color: #fff;
	border: none;
	user-select: none;
}
button:hover, button:focus-visible{
	color: #fff;
	background-color: #2980b9;
	cursor: pointer;
	outline: none;
}
</style>
