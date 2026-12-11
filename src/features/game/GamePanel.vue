<script setup lang="ts">
// The game panel beside the board: the players, the rules, the moves and the controls. The old
// scripts still mark the undo and draw buttons (#undo, #draw); the panels store shows and hides it.
import PlayerBox from './PlayerBox.vue';
import RulesStrip from './RulesStrip.vue';
import MoveList from './MoveList.vue';
import {useGameStore}from './store.ts';
import {usePanelsStore}from '../layout/panels.ts';
import type {Request}from './store.ts';

// The old scripts' globals, through a binding: a template looks a bare name up on the component,
// never on the page, so a call to a global from it does nothing.
// main.js and server.js
const legacy = window as unknown as {
	undoButton(): void;
	fastrewind(): void;
	stepback(): void;
	stepforward(): void;
	fastforward(): void;
	downloadNotation(id: string): void;
	copyNotationLink(): void;
	server: {draw(): void; giveTime(): void; resign(): void};
};

const game = useGameStore();
const panels = usePanelsStore();
// red while you ask, the main color while they do; no class at all while there is nothing to ask,
// as :class would leave an empty one
const looks = (request: Request, open: string, mine: string, theirs: string) => request ? {class: {open, mine, theirs}[request]} : {};
</script>

<template>
	<Teleport to="#floating">
		<div id="rmenu" class="flex flex-column" :hidden="!panels.notation">
			<div class="center player-box"><PlayerBox who="opp" /></div>
			<div id="variablerules" class="flex flex-center flex-align-center"><RulesStrip /></div>

			<div class="optlist center">
				<button
					class="navitem"
					@click="legacy.undoButton()"
					data-toggle="tooltip" data-placement="auto" title="Undo move - Only works if your opponent undoes as well"
				>
					<!-- PD Icon https://www.svgrepo.com/svg/499658/undo -->
					<svg class="action-icon" viewBox="0 0 24 24" fill="none">
						<path id="undo" v-bind="looks(game.undo, 'request-undo', 'i-requested-undo', 'opp-requested-undo')" fill-rule="evenodd" clip-rule="evenodd" d="M8.70714 3.29289C9.09766 3.68342 9.09766 4.31658 8.70714 4.70711L6.41424 7H14C17.866 7 21 10.134 21 14C21 17.866 17.866 21 14 21H8.15388C7.60159 21 7.15388 20.5523 7.15388 20C7.15388 19.4477 7.60159 19 8.15388 19H14C16.7615 19 19 16.7614 19 14C19 11.2386 16.7615 9 14 9H6.41424L8.70714 11.2929C9.09766 11.6834 9.09766 12.3166 8.70714 12.7071C8.31661 13.0976 7.68345 13.0976 7.29292 12.7071L2.58582 8L7.29292 3.29289C7.68345 2.90237 8.31661 2.90237 8.70714 3.29289Z"/>
					</svg>
				</button> <button
					class="navitem"
					@click="legacy.server.draw()"
					data-toggle="tooltip" data-placement="auto" title="Request draw - Game is drawn if your opponent agrees"
				>
					<!-- MDI Icon (Apache 2.0) - handshake-outline - https://pictogrammers.com/library/mdi/icon/handshake-outline/ -->
					<svg class="action-icon" viewBox="0 0 24 24">
						<g id="draw" v-bind="looks(game.draw, 'offer-draw', 'i-offered-draw', 'opp-offered-draw')">
							<path d="M21.71 8.71C22.96 7.46 22.39 6 21.71 5.29L18.71 2.29C17.45 1.04 16 1.61 15.29 2.29L13.59 4H11C9.1 4 8 5 7.44 6.15L3 10.59V14.59L2.29 15.29C1.04 16.55 1.61 18 2.29 18.71L5.29 21.71C5.83 22.25 6.41 22.45 6.96 22.45C7.67 22.45 8.32 22.1 8.71 21.71L11.41 19H15C16.7 19 17.56 17.94 17.87 16.9C19 16.6 19.62 15.74 19.87 14.9C21.42 14.5 22 13.03 22 12V9H21.41L21.71 8.71M20 12C20 12.45 19.81 13 19 13L18 13L18 14C18 14.45 17.81 15 17 15L16 15L16 16C16 16.45 15.81 17 15 17H10.59L7.31 20.28C7 20.57 6.82 20.4 6.71 20.29L3.72 17.31C3.43 17 3.6 16.82 3.71 16.71L5 15.41V11.41L7 9.41V11C7 12.21 7.8 14 10 14S13 12.21 13 11H20V12M20.29 7.29L18.59 9H11V11C11 11.45 10.81 12 10 12S9 11.45 9 11V8C9 7.54 9.17 6 11 6H14.41L16.69 3.72C17 3.43 17.18 3.6 17.29 3.71L20.28 6.69C20.57 7 20.4 7.18 20.29 7.29Z"/>
						</g>
					</svg>
				</button> <button
					class="navitem"
					@click="legacy.server.giveTime()"
					data-toggle="tooltip" data-placement="auto" title="Give 15 seconds to your opponent"
				>
					<!-- Clock Plus Icon - Dazzle UI | https://www.svgrepo.com/svg/532112/clock-plus -->
					<svg class="action-icon" viewBox="0 0 24 24" fill="transparent">
						<path d="M12 16.5V8.5M16 12.5L8 12.5008M3 5.5L5 3.5M21 5.5L19 3.5M20 12.5C20 16.9183 16.4183 20.5 12 20.5C7.58172 20.5 4 16.9183 4 12.5C4 8.08172 7.58172 4.5 12 4.5C16.4183 4.5 20 8.08172 20 12.5Z" 
						stroke="var(--primary-stroke-color)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
				</button> <button
					class="navitem"
					@click="legacy.server.resign()"
					data-toggle="tooltip" data-placement="auto" title="Resign - You lose the game immediately"
				>
					<!-- MIT Icon https://www.svgrepo.com/svg/372434/flag -->
					<svg class="action-icon" viewBox="0 0 36 36">
						<g>
							<path class="clr-i-outline clr-i-outline-path-1" d="M6,34a1.5,1.5,0,0,1-1.5-1.5V3A1.5,1.5,0,0,1,7.5,3V32.5A1.5,1.5,0,0,1,6,34Z"/>
							<path class="clr-i-outline clr-i-outline-path-2" d="M30.55,3.82a1,1,0,0,0-1,0,14.9,14.9,0,0,1-6.13,1.16,13.11,13.11,0,0,1-5.18-1.49,12.78,12.78,0,0,0-5-1.45A10.86,10.86,0,0,0,9,2.85V5.08A8.8,8.8,0,0,1,13.25,4a11.22,11.22,0,0,1,4.2,1.28,14.84,14.84,0,0,0,6,1.66A18.75,18.75,0,0,0,29,6.12V18.95a16.16,16.16,0,0,1-5.58.93,13.11,13.11,0,0,1-5.18-1.49,12.78,12.78,0,0,0-5-1.45A10.86,10.86,0,0,0,9,17.79V20a8.8,8.8,0,0,1,4.25-1.08,11.22,11.22,0,0,1,4.2,1.28,14.84,14.84,0,0,0,6,1.66,16.79,16.79,0,0,0,7-1.37,1,1,0,0,0,.55-.89V4.67A1,1,0,0,0,30.55,3.82Z" stroke="var(--primary-fill-color)" stroke-width="1" stroke-linejoin="round"/>
						</g>
					</svg>
				</button>
			</div>

			<div id="notationbar" class="flex--1">
				<MoveList />
			</div>

			<div class="optlist center">
				<button class="navitem" @click="legacy.fastrewind()" data-toggle="tooltip" data-placement="auto" title="Jump to the start of the game">
					<!-- PD Icon https://www.svgrepo.com/svg/489570/player-previous -->
					<svg class="action-icon" viewBox="0 0 24 24" fill="none">
						<g clip-path="url(#clip0_429_11234)" fill="none" stroke="var(--primary-stroke-color)">
							<path d="M21 17.1962L21 6.80387C21 5.26427 19.3333 4.30202 18 5.07182L15 6.80387L15 17.1962L18 18.9282C19.3333 19.698 21 18.7358 21 17.1962Z" stroke-width="2" stroke-linejoin="round"/>
							<path d="M3 13.7321C1.66667 12.9623 1.66667 11.0377 3 10.2679L12 5.0718C13.3333 4.302 15 5.26425 15 6.80385L15 17.1962C15 18.7358 13.3333 19.698 12 18.9282L3 13.7321Z" stroke-width="2" stroke-linejoin="round"/>
						</g>
					</svg>
				</button> <button class="navitem" @click="legacy.stepback()" data-toggle="tooltip" data-placement="auto" title="Step back one move">
					<!-- PD Icon https://www.svgrepo.com/svg/489569/player-start -->
					<svg class="action-icon" viewBox="0 0 24 24" fill="none">
						<g clip-path="url(#clip0_429_11145)" fill="none" stroke="var(--primary-stroke-color)">
							<path d="M7 13.7321C5.66667 12.9623 5.66667 11.0377 7 10.2679L16 5.0718C17.3333 4.302 19 5.26425 19 6.80385L19 17.1962C19 18.7358 17.3333 19.698 16 18.9282L7 13.7321Z" stroke-width="2" stroke-linejoin="round"/>
							<path d="M4 19L4 5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						</g>
					</svg>
				</button> <button class="navitem" @click="legacy.stepforward()" data-toggle="tooltip" data-placement="auto" title="Step forward one move">
					<!-- PD Icon https://www.svgrepo.com/svg/489564/player-end -->
					<svg class="action-icon" viewBox="0 0 24 24" fill="none">
						<g clip-path="url(#clip0_429_11142)" fill="none" stroke="var(--primary-stroke-color)">
							<path d="M17 10.2679C18.3333 11.0377 18.3333 12.9623 17 13.7321L8 18.9282C6.66667 19.698 5 18.7358 5 17.1962L5 6.80385C5 5.26425 6.66667 4.302 8 5.0718L17 10.2679Z" stroke-width="2" stroke-linejoin="round"/>
							<path d="M20 5V19" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						</g>
					</svg>
				</button> <button class="navitem" @click="legacy.fastforward()" data-toggle="tooltip" data-placement="auto" title="Jump to the end of the game">
					<!-- PD Icon https://www.svgrepo.com/svg/489566/player-next -->
					<svg class="action-icon" viewBox="0 0 24 24" fill="none">
						<g clip-path="url(#clip0_429_11073)" fill="none" stroke="var(--primary-stroke-color)">
							<path d="M3 6.80383V17.1961C3 18.7357 4.66667 19.698 6 18.9282L9 17.1961L9 6.80383L6 5.07177C4.66667 4.30197 3 5.26423 3 6.80383Z" stroke-width="2" stroke-linejoin="round"/>
							<path d="M21 10.2679C22.3333 11.0377 22.3333 12.9623 21 13.7321L12 18.9282C10.6667 19.698 9 18.7358 9 17.1962L9 6.80385C9 5.26425 10.6667 4.302 12 5.0718L21 10.2679Z" stroke-width="2" stroke-linejoin="round"/>
						</g>
					</svg>
				</button>
			</div>

			<div class="optlist center">
				<a
					id="download_notation"
					class="navitem"
					@click="legacy.downloadNotation('download_notation')"
					data-toggle="tooltip" data-placement="auto" title="Download the game as a PTN-file"
					href="#"
				>
					<!-- PD Icon https://www.svgrepo.com/svg/381635/file-download -->
					<svg class="action-icon" viewBox="0 0 24 24">
						<path fill-rule="evenodd" d="M15,3.41421356 L15,7 L18.5857864,7 L15,3.41421356 Z M19,9 L15,9 C13.8954305,9 13,8.1045695 13,7 L13,3 L5,3 L5,21 L19,21 L19,9 Z M5,1 L15.4142136,1 L21,6.58578644 L21,21 C21,22.1045695 20.1045695,23 19,23 L5,23 C3.8954305,23 3,22.1045695 3,21 L3,3 C3,1.8954305 3.8954305,1 5,1 Z M11,14.5857864 L11,10 L13,10 L13,14.5857864 L14.2928932,13.2928932 L15.7071068,14.7071068 L12,18.4142136 L8.29289322,14.7071068 L9.70710678,13.2928932 L11,14.5857864 Z"/>
					</svg>
				</a> <button
					class="navitem"
					@click="legacy.copyNotationLink()"
					data-toggle="tooltip" data-placement="auto" title="Copy a link to this game to your clipboard"
				>
					<!-- MLP Icon https://www.svgrepo.com/svg/503047/link -->
					<svg class="action-icon" viewBox="0 0 24 24" fill="none">
						<path fill-rule="evenodd" clip-rule="evenodd" d="M10.975 14.51a1.05 1.05 0 0 0 0-1.485 2.95 2.95 0 0 1 0-4.172l3.536-3.535a2.95 2.95 0 1 1 4.172 4.172l-1.093 1.092a1.05 1.05 0 0 0 1.485 1.485l1.093-1.092a5.05 5.05 0 0 0-7.142-7.142L9.49 7.368a5.05 5.05 0 0 0 0 7.142c.41.41 1.075.41 1.485 0zm2.05-5.02a1.05 1.05 0 0 0 0 1.485 2.95 2.95 0 0 1 0 4.172l-3.5 3.5a2.95 2.95 0 1 1-4.171-4.172l1.025-1.025a1.05 1.05 0 0 0-1.485-1.485L3.87 12.99a5.05 5.05 0 0 0 7.142 7.142l3.5-3.5a5.05 5.05 0 0 0 0-7.142 1.05 1.05 0 0 0-1.485 0z"/>
					</svg>
				</button>
			</div>

			<div class="center player-box"><PlayerBox who="me" /></div>
		</div>
	</Teleport>
</template>
