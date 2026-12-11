<script setup lang="ts">
// The alert bar at the foot of the page, drawn into the old page's #alertbox; notify.ts says what it shows.
import {alertBar, dismiss}from '../notify.ts';

let sliding: Animation | null = null;

// up and away, as jQuery's slideUp took it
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
	<Teleport to="#alertbox">
		<div class="alerts">
			<Transition :css="false" @leave="slide" @leave-cancelled="stay">
				<div v-show="alertBar.shown" id="alert" class="alert alert-dismissible" :class="alertBar.type && `alert-${alertBar.type}`" role="alert">
					<button type="button" class="close" aria-label="Close" @click="dismiss()">
						<span aria-hidden="true">&times;</span>
					</button>
					<span id="alert-text">{{ alertBar.text }}</span>
				</div>
			</Transition>
		</div>
	</Teleport>
</template>
