<script setup lang="ts">
// The alert bar in #alertbox: notify.ts says what its passing message shows. The slot holds what stays up
// above it, such as the connection's state, so no message replaces it.
import {alertBar, dismiss}from '../notify.ts';

let sliding: Animation | null = null;

// slides up out of view
function slide(el: Element, done: () => void){
	if(!alertBar.slide){
		done();
		return;
	}
	const {height, paddingTop, paddingBottom}= getComputedStyle(el);
	(el as HTMLElement).style.overflow = 'hidden';
	sliding = el.animate([{height, paddingTop, paddingBottom}, {height: '0px', paddingTop: '0px', paddingBottom: '0px'}], {duration: 500, easing: 'ease-in-out'});
	sliding.onfinish = () => {
		(el as HTMLElement).style.overflow = '';
		done();
	};
}

// a new message while it slides away
function stay(el: Element){
	sliding?.cancel();
	(el as HTMLElement).style.overflow = '';
}
</script>

<template>
	<div id="alertbox" class="alert-bar">
		<slot />
		<div class="alerts">
			<Transition :css="false" @leave="slide" @leave-cancelled="stay">
				<div v-show="alertBar.shown" id="alert" class="alert alert-dismissible alert-bar__alert" :class="alertBar.type && `alert-${alertBar.type}`" role="alert">
					<button type="button" class="close" aria-label="Close" @click="dismiss()">
						<span aria-hidden="true">&times;</span>
					</button>
					<span id="alert-text">{{ alertBar.text }}</span>
				</div>
			</Transition>
		</div>
	</div>
</template>

<style scoped>
.alert-bar {
	position: absolute;
	bottom: 30px;
	z-index: 999;
	left: 20%;
	right: 20%;
}
.alert-bar__alert {
	margin: 0px;
}
</style>
