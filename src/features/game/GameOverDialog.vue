<script setup lang="ts">
// The ended game's result and what to do next.
import Button from '../../shared/ui/Button.vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {showDialog}from '../../shared/ui/dialogs.ts';
import {useGameStore}from './store.ts';

import {copyGameIdToClipboard, copyNotationLink, copyNotationToClipboard, downloadNotation, openInPtnNinja}from './notation.ts';
import {server}from './server.ts';
const game = useGameStore();
</script>

<template>
	<div v-show="game.gameOverButton" id="open-game-over" class="game-over__open display--flex">
		<button class="btn btn-pill btn-secondary game-over__open-button" @click="showDialog('gameoveralert')"><h4>Open Game Over Info</h4></button>
	</div>
	<AppDialog id="gameoveralert" size="md">
		<template #title>Game Over</template>
		<div class="display--flex margin-bottom--8">
			<div class="col-sm-12 text-align--center" id="gameoveralert-text"><template v-if="game.gameOverResult !== null">Game over <span class="font-weight--bold">{{ game.gameOverResult }}</span><br></template>{{ game.gameOverText }}</div>
		</div>
		<div class="display--flex flex-direction--column gap--8 width--100">
			<div class="display--flex justify-content--center flex-wrap--wrap gap--8">
				<Button pill @click="copyGameIdToClipboard()" data-toggle="tooltip" data-placement="top" title="Copy game ID to your clipboard" class="game-over__action hidden">
					<!-- MIT Icon https://www.svgrepo.com/svg/500354/copy -->
					<svg viewBox="0 0 16 16">
						<path d="M13.49 3 10.74.37A1.22 1.22 0 0 0 9.86 0h-4a1.25 1.25 0 0 0-1.22 1.25v11a1.25 1.25 0 0 0 1.25 1.25h6.72a1.25 1.25 0 0 0 1.25-1.25V3.88a1.22 1.22 0 0 0-.37-.88zm-.88 9.25H5.89v-11h2.72v2.63a1.25 1.25 0 0 0 1.25 1.25h2.75zm0-8.37H9.86V1.25l2.75 2.63z"/>
						<path d="M10.11 14.75H3.39v-11H4V2.5h-.61a1.25 1.25 0 0 0-1.25 1.25v11A1.25 1.25 0 0 0 3.39 16h6.72a1.25 1.25 0 0 0 1.25-1.25v-.63h-1.25z"/>
					</svg>
					Copy Game ID
				</Button>
				<Button pill id="rematch" :disabled="game.rematchDisabled" v-show="game.rematchShown" @click="server.rematch()" data-toggle="tooltip" data-placement="top" title="Request a rematch to the other player" class="game-over__action">
					<!-- Lucide Icons (ISC) - swords - https://lucide.dev/icons/swords -->
					<svg class="size--20" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
						<g fill="none" stroke="var(--primary-stroke-color)" stroke-width="2" >
							<path vector-effect="non-scaling-stroke" d="m13 19 6-6" />
							<path vector-effect="non-scaling-stroke" d="M14.5 17.5 3.586 6.586A2 2 0 013 5.172V3h2.172a2 2 0 011.414.586L17.5 14.5" />
							<path vector-effect="non-scaling-stroke" d="m14.828 6.172 2.586-2.586A2 2 0 0118.828 3H21v2.172a2 2 0 01-.586 1.414l-2.586 2.586" />
							<path vector-effect="non-scaling-stroke" d="m16 16 4 4" />
							<path vector-effect="non-scaling-stroke" d="m19 21 2-2" />
							<path vector-effect="non-scaling-stroke" d="m5 14 4 4" />
							<path vector-effect="non-scaling-stroke" d="m5 21-2-2" />
							<path vector-effect="non-scaling-stroke" d="M7.5 16.5 4 20" />
						</g>
					</svg>
					Request Rematch
				</Button>
			</div>
			<div class="display--flex justify-content--center flex-wrap--wrap gap--8">
				<Button pill @click="copyNotationToClipboard()" data-toggle="tooltip" data-placement="top" title="Copy PTN output of this game to your clipboard" class="game-over__action">
					<!-- MIT Icon https://www.svgrepo.com/svg/500354/copy -->
					<svg viewBox="0 0 16 16">
						<path d="M13.49 3 10.74.37A1.22 1.22 0 0 0 9.86 0h-4a1.25 1.25 0 0 0-1.22 1.25v11a1.25 1.25 0 0 0 1.25 1.25h6.72a1.25 1.25 0 0 0 1.25-1.25V3.88a1.22 1.22 0 0 0-.37-.88zm-.88 9.25H5.89v-11h2.72v2.63a1.25 1.25 0 0 0 1.25 1.25h2.75zm0-8.37H9.86V1.25l2.75 2.63z"/>
						<path d="M10.11 14.75H3.39v-11H4V2.5h-.61a1.25 1.25 0 0 0-1.25 1.25v11A1.25 1.25 0 0 0 3.39 16h6.72a1.25 1.25 0 0 0 1.25-1.25v-.63h-1.25z"/>
					</svg>
					Copy PTN Text
				</Button>
				<Button pill href="#" @click="openInPtnNinja()" data-toggle="tooltip" data-placement="top" title="Open this game in PTN Ninja" class="game-over__action">
					<!-- MIT Icon https://www.svgrepo.com/svg/326731/open-outline -->
					<svg viewBox="0 0 512 512">
						<g stroke="var(--primary-stroke-color)" stroke-width="40">
							<path d="M384,224V408a40,40,0,0,1-40,40H104a40,40,0,0,1-40-40V168a40,40,0,0,1,40-40H271.48" style="fill:none; stroke-linecap:round; stroke-linejoin:round;" />
							<polyline points="336 64 448 64 448 176" style="fill:none; stroke-linecap:round; stroke-linejoin:round;" />
							<line x1="224" y1="288" x2="440" y2="72" style="fill:none; stroke-linecap:round; stroke-linejoin:round;" />
						</g>
					</svg>
					Open in PTN Ninja
				</Button>
			</div>
			<div class="display--flex flex-wrap--wrap gap--8 justify-content--center">
				<Button pill id="download_notation_go" @click.prevent="downloadNotation()" data-toggle="tooltip" data-placement="top" title="Download the game as a PTN file" href="#" class="game-over__action">
					<!-- PD Icon https://www.svgrepo.com/svg/381635/file-download -->
					<svg viewBox="0 0 24 24">
						<path fill-rule="evenodd" d="M15,3.41421356 L15,7 L18.5857864,7 L15,3.41421356 Z M19,9 L15,9 C13.8954305,9 13,8.1045695 13,7 L13,3 L5,3 L5,21 L19,21 L19,9 Z M5,1 L15.4142136,1 L21,6.58578644 L21,21 C21,22.1045695 20.1045695,23 19,23 L5,23 C3.8954305,23 3,22.1045695 3,21 L3,3 C3,1.8954305 3.8954305,1 5,1 Z M11,14.5857864 L11,10 L13,10 L13,14.5857864 L14.2928932,13.2928932 L15.7071068,14.7071068 L12,18.4142136 L8.29289322,14.7071068 L9.70710678,13.2928932 L11,14.5857864 Z"/>
					</svg>
					Download PTN
				</Button>
				<Button pill @click="copyNotationLink()" data-toggle="tooltip" data-placement="top" title="Copy play tak link to this game to your clipboard" class="game-over__action">
					<!-- MLP Icon https://www.svgrepo.com/svg/503047/link -->
					<svg viewBox="0 0 24 24" fill="none">
						<path fill-rule="evenodd" clip-rule="evenodd" d="M10.975 14.51a1.05 1.05 0 0 0 0-1.485 2.95 2.95 0 0 1 0-4.172l3.536-3.535a2.95 2.95 0 1 1 4.172 4.172l-1.093 1.092a1.05 1.05 0 0 0 1.485 1.485l1.093-1.092a5.05 5.05 0 0 0-7.142-7.142L9.49 7.368a5.05 5.05 0 0 0 0 7.142c.41.41 1.075.41 1.485 0zm2.05-5.02a1.05 1.05 0 0 0 0 1.485 2.95 2.95 0 0 1 0 4.172l-3.5 3.5a2.95 2.95 0 1 1-4.171-4.172l1.025-1.025a1.05 1.05 0 0 0-1.485-1.485L3.87 12.99a5.05 5.05 0 0 0 7.142 7.142l3.5-3.5a5.05 5.05 0 0 0 0-7.142 1.05 1.05 0 0 0-1.485 0z"/>
					</svg>
					Copy Play Tak Link
				</Button>
			</div>
		</div>
	</AppDialog>
</template>

<style scoped>
.game-over__open {
	top: 70px;
	position: absolute;
	z-index: 9;
	left: 0;
	right: 0;
	margin-left: auto;
	margin-right: auto;
	width: 214px;
}
.game-over__open-button {
	height: auto;
	background-color: var(--secondary-bg-color);
}
.game-over__action {
	display: inline-flex;
	justify-content: center;
	align-items: center;
	gap: 8px;
}
</style>
