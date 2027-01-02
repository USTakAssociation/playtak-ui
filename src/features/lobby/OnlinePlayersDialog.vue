<script setup lang="ts">
import Table from '../../shared/ui/Table.vue';
import Button from '../../shared/ui/Button.vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {useLobbyStore}from './store.ts';
import {useSessionStore}from '../session/store.ts';
import {hideDialog}from '../../shared/ui/dialogs.ts';
import ChallengeIcon from '../../shared/icons/ChallengeIcon.vue';
import MessageIcon from '../../shared/icons/MessageIcon.vue';
import PeopleIcon from '../../shared/icons/PeopleIcon.vue';

const lobby = useLobbyStore();
const session = useSessionStore();
</script>

<template>
	<AppDialog id="online-players-modal" body-class="online-players__list">
		<template #title>
			<PeopleIcon class="size--20" />
			Online Players
		</template>
		<Table body-id="online-list">
			<template v-for="p in lobby.players" :key="p">
				<tr v-if="p !== session.name">
					<td><RouterLink :to="{name: 'ratings', hash: '#' + p}" data-toggle="tooltip" :title="'Click to see ' + p + '\'s rating'" @click="hideDialog('online-players-modal')">{{ p }}</RouterLink></td>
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
