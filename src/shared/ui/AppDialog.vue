<script setup lang="ts">
// A modal dialog on the native <dialog>: Escape, focus and the backdrop come from the browser.
// It keeps Bootstrap's modal classes and markup inside, so it looks and moves as the old ones did.
import {onBeforeUnmount, ref, watch}from 'vue';
import {hideDialog, openDialogs}from './dialogs.ts';

const props = defineProps<{
	id: string;
	// the width: Bootstrap's modal-md or modal-lg; none for its default
	size?: 'md' | 'lg';
	bodyClass?: string;
}>();

const dialog = ref<HTMLDialogElement>();
// the "show" class, which runs the fade and slide in, and back out
const shown = ref(false);
// Bootstrap's fade out takes .15s
const FADE_MS = 150;
let closing: ReturnType<typeof setTimeout> | undefined;

watch(() => openDialogs.has(props.id), (open) => {
	const el = dialog.value!;
	clearTimeout(closing);
	if(open){
		if(!el.open){
			el.showModal();
			// the dialog takes focus, not its first button, which would show a focus ring
			el.focus();
		}
		// from the hidden look, so the change to "show" is animated
		void el.offsetWidth;
		shown.value = true;
	}
	else if(el.open){
		shown.value = false;
		closing = setTimeout(() => el.close(), FADE_MS);
	}
	document.body.classList.toggle('modal-open', openDialogs.size > 0);
}, {flush: 'post'});

// Escape: close with the fade, rather than at once
function onCancel(event: Event){
	event.preventDefault();
	hideDialog(props.id);
}

// a click on the dialog itself, not inside its content, is a click on the backdrop beside it
let pressedOutside = false;
function onMouseDown(event: MouseEvent){
	pressedOutside = event.target === dialog.value;
}
function onClick(event: MouseEvent){
	if(pressedOutside && event.target === dialog.value){hideDialog(props.id);}
}

// closed some other way (a second Escape the browser does not let us delay); the event comes a
// moment after close(), so by then it may have been opened again
function onClose(){
	if(dialog.value!.open){return;}
	hideDialog(props.id);
	shown.value = false;
}

onBeforeUnmount(() => {
	clearTimeout(closing);
	hideDialog(props.id);
});
</script>

<template>
	<dialog :id="id" ref="dialog" class="modal fade app-dialog" :class="{show: shown}" tabindex="-1" @cancel="onCancel" @close="onClose" @mousedown="onMouseDown" @click="onClick">
		<div class="modal-dialog modal-dialog-centered" :class="size && `modal-${size}`">
			<div class="modal-content">
				<div class="modal-header">
					<h4 class="modal-title"><slot name="title" /></h4>
					<button type="button" class="close" aria-label="Close" @click="hideDialog(id)">
						<!-- MLP Icon https://www.svgrepo.com/svg/503004/close -->
						<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd" clip-rule="evenodd" d="M19.207 6.207a1 1 0 0 0-1.414-1.414L12 10.586 6.207 4.793a1 1 0 0 0-1.414 1.414L10.586 12l-5.793 5.793a1 1 0 1 0 1.414 1.414L12 13.414l5.793 5.793a1 1 0 0 0 1.414-1.414L13.414 12l5.793-5.793z" /></svg>
					</button>
				</div>
				<div class="modal-body" :class="bodyClass">
					<slot />
				</div>
			</div>
		</div>
	</dialog>
</template>

<style>
/* the browser's own dialog box, undone: Bootstrap's .modal covers the screen and scrolls */
dialog.app-dialog {
	inset: 0;
	width: 100%;
	height: 100%;
	max-width: none;
	max-height: none;
	margin: 0;
	padding: 0;
	border: 0;
	background: transparent;
	color: inherit;
	overflow-x: hidden;
	overflow-y: auto;
}
dialog.app-dialog[open] {
	display: block;
}
dialog.app-dialog:focus {
	outline: 0;
}
/* Bootstrap's backdrop: black at half opacity, fading as the dialog does */
dialog.app-dialog::backdrop {
	background-color: rgb(0 0 0 / 0);
	transition: background-color .15s linear;
}
dialog.app-dialog.show::backdrop {
	background-color: rgb(0 0 0 / .5);
}
@media (prefers-reduced-motion: reduce) {
	dialog.app-dialog::backdrop {
		transition: none;
	}
}
</style>
