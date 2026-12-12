<script setup lang="ts">
import Table from '../../shared/ui/Table.vue';
import Button from '../../shared/ui/Button.vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {useLobbyStore}from './store.ts';
import {describe}from './format.ts';
import EllipsisIcon from '../../shared/icons/EllipsisIcon.vue';
import WatchIcon from '../../shared/icons/WatchIcon.vue';
import Menu from '../../shared/ui/Menu.vue';

const lobby = useLobbyStore();
</script>

<template>
	<AppDialog id="watchgame-modal" class="lobby-dialog" size="lg">
		<template #title>
			<!-- Remix Icon (Apache 2.0) - eye-line - https://remixicon.com/icon/eye-line -->
			<svg class="size--20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
				<path d="M12.0003 3C17.3924 3 21.8784 6.87976 22.8189 12C21.8784 17.1202 17.3924 21 12.0003 21C6.60812 21 2.12215 17.1202 1.18164 12C2.12215 6.87976 6.60812 3 12.0003 3ZM12.0003 19C16.2359 19 19.8603 16.052 20.7777 12C19.8603 7.94803 16.2359 5 12.0003 5C7.7646 5 4.14022 7.94803 3.22278 12C4.14022 16.052 7.7646 19 12.0003 19ZM12.0003 16.5C9.51498 16.5 7.50026 14.4853 7.50026 12C7.50026 9.51472 9.51498 7.5 12.0003 7.5C14.4855 7.5 16.5003 9.51472 16.5003 12C16.5003 14.4853 14.4855 16.5 12.0003 16.5ZM12.0003 14.5C13.381 14.5 14.5003 13.3807 14.5003 12C14.5003 10.6193 13.381 9.5 12.0003 9.5C10.6196 9.5 9.50026 10.6193 9.50026 12C9.50026 13.3807 10.6196 14.5 12.0003 14.5Z"/>
			</svg>
			Watch Game
		</template>
		<Table body-id="gamelist">
			<template #head>
				<td></td>
				<td style="text-align: center">Players</td>
				<td class="text-align--right">Board</td>
				<td class="lobby-table__time">Time</td>
				<td class="lobby-table__rules">Rules</td>
				<td class="hide--sm">Type</td>
				<td class="text-align--right hide--md" style="width: 40px"></td>
			</template>
			<tr v-for="g in lobby.games" :key="g.id" :class="'game' + g.id">
				<td data-toggle="tooltip" title="Watch game" @click="lobby.observe(g)">
					<Button variant="transparent"><WatchIcon /></Button>
				</td>
				<td class="lobby-table__players" @click="lobby.observe(g)">
					<!-- one .watch-player per player, each kept on one line; phones stack them and shorten long names -->
					<Button variant="transparent" class="lobby-table__watch-button" data-toggle="tooltip" title="Watch game"><span class="lobby-table__player"><span data-toggle="tooltip" title="rating">{{ g.whiteRating || '' }}</span> <span class="lobby-table__player-name" :title="g.white">{{ g.white }}</span></span> <span class="lobby-table__player">vs <span class="lobby-table__player-name" :title="g.black">{{ g.black }}</span> <span data-toggle="tooltip" title="rating">{{ g.blackRating || '' }}</span></span></Button>
				</td>
				<td><span class="badge">{{ g.size }}x{{ g.size }}</span></td>
				<td class="lobby-table__time" data-toggle="tooltip" :title="describe(g).timeTip">{{ describe(g).time }}<template v-if="describe(g).extra"><br>{{ describe(g).extra }}</template></td>
				<td class="lobby-table__rules" :data-toggle="describe(g).rules.tips.length ? 'tooltip' : undefined" :data-html="describe(g).rules.tips.length ? 'true' : undefined" :title="describe(g).rules.tips.join('<br>') || undefined"><template v-for="(line, i) in describe(g).rules.lines" :key="line"><br v-if="i">{{ line }}</template></td>
				<td class="hide--sm" data-toggle="tooltip" :title="describe(g).type.tip">{{ describe(g).type.name }}</td>
				<td class="text-align--right hide--md" style="width: 40px;" data-toggle="tooltip" data-placement="left" title="Game details">
					<Menu :id="'game-' + g.id + '-menu'" :aria-labelledby="'game-' + g.id">
						<template #toggle="toggle">
							<Button :id="'game-' + g.id" variant="transparent" v-bind="toggle" class="dropdown-toggle"><EllipsisIcon /></Button>
						</template>
						<span class="dropdown-item lobby-table__time-menu" style="display: none;"><strong>Time Control:</strong> {{ describe(g).time }}</span>
						<span v-if="describe(g).extra" class="dropdown-item lobby-table__time-menu" style="display: none;"><strong>Extra Time:</strong> {{ describe(g).extra }}</span>
						<span v-for="[label, value] in describe(g).rules.menu" :key="label" class="dropdown-item lobby-table__rules-menu" style="display: none;"><strong>{{ label }}</strong> {{ value }}</span>
						<span class="dropdown-item"><strong>Game Type:</strong> {{ describe(g).type.tip }}</span>
					</Menu>
				</td>
			</tr>
		</Table>
	</AppDialog>
</template>
