<script setup lang="ts">
// The ended game's result and what to do next.
import Button from '../../shared/ui/Button.vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {showDialog}from '../../shared/ui/dialogs.ts';
import {useGameStore}from './store.ts';

import {copyGameIdToClipboard, copyNotationLink, copyNotationToClipboard, downloadNotation, openInPtnNinja}from './notation.ts';
import {server}from './server.ts';
import SwordsIcon from '../../shared/icons/SwordsIcon.vue';
import DownloadIcon from '../../shared/icons/DownloadIcon.vue';
import LinkIcon from '../../shared/icons/LinkIcon.vue';
import CopyIcon from '../../shared/icons/CopyIcon.vue';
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
					<CopyIcon />
					Copy Game ID
				</Button>
				<Button pill id="rematch" :disabled="game.rematchDisabled" v-show="game.rematchShown" @click="server.rematch()" data-toggle="tooltip" data-placement="top" title="Request a rematch to the other player" class="game-over__action">
					<SwordsIcon class="size--20" />
					Request Rematch
				</Button>
			</div>
			<div class="display--flex justify-content--center flex-wrap--wrap gap--8">
				<Button pill @click="copyNotationToClipboard()" data-toggle="tooltip" data-placement="top" title="Copy PTN output of this game to your clipboard" class="game-over__action">
					<CopyIcon />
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
					<DownloadIcon />
					Download PTN
				</Button>
				<Button pill @click="copyNotationLink()" data-toggle="tooltip" data-placement="top" title="Copy play tak link to this game to your clipboard" class="game-over__action">
					<LinkIcon />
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
