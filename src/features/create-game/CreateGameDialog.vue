<script setup lang="ts">
// New Game: a seek for others to accept, a scratch board, or a game loaded from PTN or TPS. Logged out, only
// the last two, as a seek needs the server.
import {computed, ref, watch}from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import Tabs from '../../shared/ui/Tabs.vue';
import NewGameIcon from '../../shared/icons/NewGameIcon.vue';
import CreateGameForm from './CreateGameForm.vue';
import ScratchForm from './ScratchForm.vue';
import LoadGameForm from './LoadGameForm.vue';
import {useSessionStore}from '../session/store.ts';

const session = useSessionStore();
const online = computed(() => session.status === 'in');
const tab = ref('create-game');
// the first tab there is
watch(online, (on) => {tab.value = on ? 'create-game' : 'play-scratch';}, {immediate: true});
</script>

<template>
	<AppDialog id="creategamemodal" size="md">
		<template #title>
			<NewGameIcon />
			New Game
		</template>
		<Tabs v-model="tab" :tabs="[...online ? [{id: 'create-game'}] : [], {id: 'play-scratch'}, {id: 'load-game'}]">
			<template #create-game>
				<!-- MIT Icon https://www.svgrepo.com/svg/500504/circle-plus -->
				<svg class="stroke--primary size--20" viewBox="0 0 1024 1024">
					<g stroke-width="40" stroke-linejoin="round">
						<path d="M352 480h320a32 32 0 1 1 0 64H352a32 32 0 0 1 0-64z"/>
						<path d="M480 672V352a32 32 0 1 1 64 0v320a32 32 0 0 1-64 0z"/>
						<path d="M512 896a384 384 0 1 0 0-768 384 384 0 0 0 0 768zm0 64a448 448 0 1 1 0-896 448 448 0 0 1 0 896z"/>
					</g>
				</svg>
				Create Game
			</template>
			<template #play-scratch>
				<!-- MIT Icon https://www.svgrepo.com/svg/509349/edit-2 -->
				<svg class="size--20" viewBox="0 0 20 20" fill="none">
					<path fill-rule="evenodd" d="M15.198 3.52a1.612 1.612 0 012.223 2.336L6.346 16.421l-2.854.375 1.17-3.272L15.197 3.521zm3.725-1.322a3.612 3.612 0 00-5.102-.128L3.11 12.238a1 1 0 00-.253.388l-1.8 5.037a1 1 0 001.072 1.328l4.8-.63a1 1 0 00.56-.267L18.8 7.304a3.612 3.612 0 00.122-5.106zM12 17a1 1 0 100 2h6a1 1 0 100-2h-6z"/>
				</svg>
				Play Scratch
			</template>
			<template #load-game>
				<!-- MIT Icon https://www.svgrepo.com/svg/435972/upload -->
				<svg class="size--20" viewBox="-0.01 0 16.021 16.021">
					<path class="stroke--primary" stroke-width="0.5" stroke-linejoin="round" d="M26.172,4.877a.5.5,0,0,1-.05-.7l3.5-4.029a.519.519,0,0,1,.756,0l3.5,4.029a.5.5,0,0,1-.756.656L30.5,1.809V12.5a.5.5,0,0,1-1,0V1.809L26.878,4.828A.5.5,0,0,1,26.172,4.877ZM35,12.5a.5.5,0,1,0-.5.5A.5.5,0,0,0,35,12.5ZM35.5,8h-2a.5.5,0,0,0,0,1h2A1.5,1.5,0,0,1,37,10.5v3A1.5,1.5,0,0,1,35.5,15h-11A1.5,1.5,0,0,1,23,13.5v-3A1.5,1.5,0,0,1,24.5,9h2a.5.5,0,0,0,0-1h-2A2.5,2.5,0,0,0,22,10.5v3A2.5,2.5,0,0,0,24.5,16h11A2.5,2.5,0,0,0,38,13.5v-3A2.5,2.5,0,0,0,35.5,8Z" transform="translate(-22 0.021)"/>
				</svg>
				Load Game
			</template>
		</Tabs>
		<div class="tab-content margin-top--8">
			<div
				class="tab-pane fade"
				id="create-game" :class="{'show active': tab === 'create-game'}"
				role="tabpanel"
				aria-labelledby="create-game"
			>
				<CreateGameForm />
			</div>
			<div class="tab-pane fade" id="play-scratch" :class="{'show active': tab === 'play-scratch'}" role="tabpanel" aria-labelledby="play-scratch">
				<ScratchForm />
			</div>
			<div
				class="tab-pane fade"
				id="load-game" :class="{'show active': tab === 'load-game'}"
				role="tabpanel"
				aria-labelledby="load-game"
			>
				<LoadGameForm />
			</div>
		</div>
	</AppDialog>
</template>
