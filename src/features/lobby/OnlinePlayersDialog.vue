<script setup lang="ts">
import Table from '../../shared/ui/Table.vue';
import Button from '../../shared/ui/Button.vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {useLobbyStore}from './store.ts';
import {useSessionStore}from '../session/store.ts';
import ChallengeIcon from '../../shared/icons/ChallengeIcon.vue';
import MessageIcon from '../../shared/icons/MessageIcon.vue';

const lobby = useLobbyStore();
const session = useSessionStore();
</script>

<template>
	<AppDialog id="online-players-modal" body-class="online-players__list">
		<template #title>
			<!-- MIT Icon https://www.svgrepo.com/svg/347809/people -->
			<svg class="size--20" viewBox="0 0 24 24">
				<g stroke="var(--primary-fill-color)" stroke-width="0.6">
					<path fill-rule="evenodd" d="M3.5 8a5.5 5.5 0 118.596 4.547 9.005 9.005 0 015.9 8.18.75.75 0 01-1.5.045 7.5 7.5 0 00-14.993 0 .75.75 0 01-1.499-.044 9.005 9.005 0 015.9-8.181A5.494 5.494 0 013.5 8zM9 4a4 4 0 100 8 4 4 0 000-8z"/>
					<path d="M17.29 8c-.148 0-.292.01-.434.03a.75.75 0 11-.212-1.484 4.53 4.53 0 013.38 8.097 6.69 6.69 0 013.956 6.107.75.75 0 01-1.5 0 5.193 5.193 0 00-3.696-4.972l-.534-.16v-1.676l.41-.209A3.03 3.03 0 0017.29 8z"/>
				</g>
			</svg>
			Online Players
		</template>
		<Table body-id="online-list">
			<template v-for="p in lobby.players" :key="p">
				<tr v-if="p !== session.name">
					<td><a :href="'ratings.html#' + p" target="_blank" data-toggle="tooltip" :title="'Click to see ' + p + '\'s rating'">{{ p }}</a></td>
					<!-- shortcut: the buttons sit in the row outside any cell, as the old list's markup ended up; the dialog's look depends on it, so put them in the cell when that dialog is redesigned -->
					<td></td>
					<Button variant="transparent" data-toggle="tooltip" :title="'Challenge ' + p" @click="lobby.challenge(p)"><ChallengeIcon /></Button>
					<Button variant="transparent" data-toggle="tooltip" :title="'Message ' + p" @click="lobby.message(p)"><MessageIcon /></Button>
				</tr>
			</template>
		</Table>
	</AppDialog>
</template>

<style scoped>
/* AppDialog's body, so not this component's */
:deep(.online-players__list) {
	max-height: 300px;
	min-height: 200px;
	overflow-y: scroll;
}
</style>
