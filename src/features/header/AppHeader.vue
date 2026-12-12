<script setup lang="ts">
// The header: name and rating, sound, settings, log in/out, and the menu, folded behind a button when narrow.
import {nextTick}from 'vue';
import Button from '../../shared/ui/Button.vue';
import {showDialog}from '../../shared/ui/dialogs.ts';
import {useLobbyStore}from '../lobby/store.ts';
import {useSessionStore}from '../session/store.ts';
import {useSettingsStore}from '../settings/store.ts';
import {soundOn}from '../settings/page.ts';
import {isMobileUserAgent}from '../settings/styles.ts';
import {closeMenu, menuOpen}from './menu.ts';
import {usePanelsStore}from '../layout/panels.ts';

import {server}from '../game/server.ts';

// the page fullscreen, or back
let fullscreen = false;
function togglefs(){
	if(fullscreen){void document.exitFullscreen();}
	else{void document.documentElement.requestFullscreen();}
	fullscreen = !fullscreen;
}

const lobby = useLobbyStore();
const session = useSessionStore();
const settings = useSettingsStore();
const panels = usePanelsStore();
// iOS has no fullscreen for pages
const fullscreenButton = isMobileUserAgent() && !/iphone|ipod|ipad/.test(navigator.userAgent.toLowerCase());

function open(dialog: string){
	showDialog(dialog);
	void closeMenu();
}

async function showEvents(){
	session.landing = true;
	void closeMenu();
	await nextTick();
	document.getElementById('events')?.scrollIntoView();
}
</script>

<template>
	<header id="header" class="app-header display--flex justify-content--space-between flex-direction--row-reverse align-items--start flex-wrap--wrap" :style="{height: menuOpen ? 'auto' : undefined}">
		<div class="app-header__actions display--flex justify-content--end">
			<a
				v-show="session.status === 'in'"
				id="playerinfo"
				class="bare-button bare-button--link display--flex"
				:href="session.name && !session.name.startsWith('Guest') ? `ratings.html#${session.name}` : 'ratings.html'"
				target="_blank"
				data-toggle="tooltip"
				data-placement="bottom"
				title="Your username and rating, click to see rating list"
			>
				<span id="player-name">{{ session.name }}</span> &nbsp;
				<span id="player-rating">({{ session.rating || 'ratings' }})</span>
			</a>
			<button
				v-show="!settings.values.sound"
				id="soundoff"
				class="bare-button"
				@click="soundOn()"
				data-toggle="tooltip"
				data-placement="bottom"
				title="Sound is off"
			>
				<!-- MIT Icon https://www.svgrepo.com/svg/378707/sound-off -->
				<svg class="size--24" viewBox="0 0 24 24" fill="none">
					<g fill="none" stroke="var(--primary-stroke-color)">
						<path d="M22 15L16 9.00001M22 9L16 15" stroke-width="2" stroke-linecap="round"/>
						<path d="M2 14.9588L2 9.04123C2 8.46617 2.44772 8 3 8H6.58579C6.851 8 7.10536 7.8903 7.29289 7.69503L10.2929 4.30706C10.9229 3.65112 12 4.11568 12 5.04332V18.9567C12 19.8908 10.91 20.3524 10.2839 19.6834L7.29437 16.3145C7.10615 16.1134 6.84791 16 6.57824 16H3C2.44772 16 2 15.5338 2 14.9588Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</g>
				</svg>
			</button>
			<button v-show="settings.values.sound" id="soundon" class="bare-button" @click="settings.values.sound = false" data-toggle="tooltip" data-placement="bottom" title="Sound is on">
				<!-- MIT Icon https://www.svgrepo.com/svg/378708/sound-on -->
				<svg class="size--24" viewBox="0 0 24 24" fill="none">
					<g fill="none" stroke="var(--primary-stroke-color)">
						<path d="M2 14.9588L2 9.04123C2 8.46617 2.44772 8 3 8H6.58579C6.851 8 7.10536 7.8903 7.29289 7.69503L10.2929 4.30706C10.9229 3.65112 12 4.11568 12 5.04332V18.9567C12 19.8908 10.91 20.3524 10.2839 19.6834L7.29437 16.3145C7.10615 16.1134 6.84791 16 6.57824 16H3C2.44772 16 2 15.5338 2 14.9588Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M16 8.5C17.3333 10.2778 17.3333 13.7222 16 15.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M19 5C22.9879 8.80835 23.0121 15.2171 19 19" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
					</g>
				</svg>
			</button>
			<button class="bare-button" @click="panels.settingsOpen = !panels.settingsOpen" data-toggle="tooltip" data-placement="bottom" title="Open settings menu">
				<!-- Apache icon https://www.svgrepo.com/svg/340999/settings -->
				<svg class="size--24" viewBox="0 0 32 32" id="icon">
					<g stroke="var(--primary-fill-color)" stroke-width="0.35" stroke-linejoin="round">
						<path d="M27,16.76c0-.25,0-.5,0-.76s0-.51,0-.77l1.92-1.68A2,2,0,0,0,29.3,11L26.94,7a2,2,0,0,0-1.73-1,2,2,0,0,0-.64.1l-2.43.82a11.35,11.35,0,0,0-1.31-.75l-.51-2.52a2,2,0,0,0-2-1.61H13.64a2,2,0,0,0-2,1.61l-.51,2.52a11.48,11.48,0,0,0-1.32.75L7.43,6.06A2,2,0,0,0,6.79,6,2,2,0,0,0,5.06,7L2.7,11a2,2,0,0,0,.41,2.51L5,15.24c0,.25,0,.5,0,.76s0,.51,0,.77L3.11,18.45A2,2,0,0,0,2.7,21L5.06,25a2,2,0,0,0,1.73,1,2,2,0,0,0,.64-.1l2.43-.82a11.35,11.35,0,0,0,1.31.75l.51,2.52a2,2,0,0,0,2,1.61h4.72a2,2,0,0,0,2-1.61l.51-2.52a11.48,11.48,0,0,0,1.32-.75l2.42.82a2,2,0,0,0,.64.1,2,2,0,0,0,1.73-1L29.3,21a2,2,0,0,0-.41-2.51ZM25.21,24l-3.43-1.16a8.86,8.86,0,0,1-2.71,1.57L18.36,28H13.64l-.71-3.55a9.36,9.36,0,0,1-2.7-1.57L6.79,24,4.43,20l2.72-2.4a8.9,8.9,0,0,1,0-3.13L4.43,12,6.79,8l3.43,1.16a8.86,8.86,0,0,1,2.71-1.57L13.64,4h4.72l.71,3.55a9.36,9.36,0,0,1,2.7,1.57L25.21,8,27.57,12l-2.72,2.4a8.9,8.9,0,0,1,0,3.13L27.57,20Z" transform="translate(0 0)"/>
						<path d="M16,22a6,6,0,1,1,6-6A5.94,5.94,0,0,1,16,22Zm0-10a3.91,3.91,0,0,0-4,4,3.91,3.91,0,0,0,4,4,3.91,3.91,0,0,0,4-4A3.91,3.91,0,0,0,16,12Z" transform="translate(0 0)"/>
					</g>
				</svg>
			</button>
			<Button v-show="session.status !== 'in'" id="login-button" variant="primary" pill slim class="app-header__login" @click="server.loginbutton()">
				Log In
			</Button>
			<button v-show="session.status === 'in'" id="logout-button" class="bare-button" @click="server.loginbutton()" data-toggle="tooltip" data-placement="bottom" title="Log out">
				<!-- PD Icon https://www.svgrepo.com/svg/499618/logout -->
				<svg class="size--24" viewBox="0 0 24 24" fill="none">
					<path fill-rule="evenodd" clip-rule="evenodd" d="M2 6.5C2 4.01472 4.01472 2 6.5 2H12C14.2091 2 16 3.79086 16 6V7C16 7.55228 15.5523 8 15 8C14.4477 8 14 7.55228 14 7V6C14 4.89543 13.1046 4 12 4H6.5C5.11929 4 4 5.11929 4 6.5V17.5C4 18.8807 5.11929 20 6.5 20H12C13.1046 20 14 19.1046 14 18V17C14 16.4477 14.4477 16 15 16C15.5523 16 16 16.4477 16 17V18C16 20.2091 14.2091 22 12 22H6.5C4.01472 22 2 19.9853 2 17.5V6.5ZM18.2929 8.29289C18.6834 7.90237 19.3166 7.90237 19.7071 8.29289L22.7071 11.2929C23.0976 11.6834 23.0976 12.3166 22.7071 12.7071L19.7071 15.7071C19.3166 16.0976 18.6834 16.0976 18.2929 15.7071C17.9024 15.3166 17.9024 14.6834 18.2929 14.2929L19.5858 13L11 13C10.4477 13 10 12.5523 10 12C10 11.4477 10.4477 11 11 11L19.5858 11L18.2929 9.70711C17.9024 9.31658 17.9024 8.68342 18.2929 8.29289Z" />
				</svg>
			</button>
		</div>
		<div id="menu-toggle" class="app-header__menu-toggle flex--20">
			<Button variant="link" @click="menuOpen = !menuOpen">
				<div v-show="!menuOpen" id="mobile-open">
					<!-- MLP Icon https://www.svgrepo.com/svg/503053/menu -->
					<svg viewBox="0 0 24 24" fill="none">
						<path fill-rule="evenodd" clip-rule="evenodd" d="M2 7a1 1 0 0 1 1-1h18a1 1 0 1 1 0 2H3a1 1 0 0 1-1-1zm0 5a1 1 0 0 1 1-1h18a1 1 0 1 1 0 2H3a1 1 0 0 1-1-1zm1 4a1 1 0 1 0 0 2h18a1 1 0 1 0 0-2H3z" />
					</svg>
				</div>
				<div v-show="menuOpen" id="mobile-close">
					<!-- MLP Icon https://www.svgrepo.com/svg/503004/close -->
					<svg viewBox="0 0 24 24" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M19.207 6.207a1 1 0 0 0-1.414-1.414L12 10.586 6.207 4.793a1 1 0 0 0-1.414 1.414L10.586 12l-5.793 5.793a1 1 0 1 0 1.414 1.414L12 13.414l5.793 5.793a1 1 0 0 0 1.414-1.414L13.414 12l5.793-5.793z"/>
					</svg>
				</div>
			</Button>
		</div>
		<nav id="menu-wrapper" class="app-header__nav">
			<ul id="main-nav" class="app-header__menu display--flex">
				<li class="app-header__menu-item">
					<button class="bare-button app-header__link app-header__link--button" @click="open('creategamemodal')" data-toggle="tooltip" data-placement="auto" title="Create an online game, a scratch board, or load from PTN/TPS">
						<!-- MDI Icon (Apache 2.0) - checkerboard-plus - https://pictogrammers.com/library/mdi/icon/checkerboard-plus/ -->
						<svg class="size--20" viewBox="0 0 24 24">
							<path d="M19 17H22V19H19V22H17V19H14V17H17V14H19V17M8 16H12V12H8V16M12 12H16V8H12V12M2 2V22H13.54C13 21.42 12.63 20.74 12.36 20H8V16H4V12H8V8H4V4H8V8H12V4H16V8H20V12.36C20.74 12.63 21.42 13 22 13.54V2H2Z"></path>
						</svg>
						New Game
					</button>
				</li>
				<li class="app-header__menu-item">
					<button class="bare-button app-header__link app-header__link--button" style="min-width: 124px" @click="open('joingame-modal')"
						data-toggle="tooltip" data-placement="auto" title="Available humans + AIs to play against">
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
						Join Game
						<span id="seeks" class="badge padding--0"><span id="seekcount" class="app-header__count app-header__count--players" :class="{'app-header__count--private': lobby.hasPrivateSeek}">{{ lobby.playerSeeks.length }}</span><span id="seekcountbot" class="app-header__count">{{ lobby.botSeeks.length }}</span></span>
					</button>
				</li>
				<li class="app-header__menu-item">
					<button class="bare-button app-header__link app-header__link--button" style="min-width: 76px" @click="open('watchgame-modal')"
						data-toggle="tooltip" data-placement="auto" title="Games in progress">
						<!-- Remix Icon (Apache 2.0) - eye-line - https://remixicon.com/icon/eye-line -->
						<svg class="size--20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
							<path d="M12.0003 3C17.3924 3 21.8784 6.87976 22.8189 12C21.8784 17.1202 17.3924 21 12.0003 21C6.60812 21 2.12215 17.1202 1.18164 12C2.12215 6.87976 6.60812 3 12.0003 3ZM12.0003 19C16.2359 19 19.8603 16.052 20.7777 12C19.8603 7.94803 16.2359 5 12.0003 5C7.7646 5 4.14022 7.94803 3.22278 12C4.14022 16.052 7.7646 19 12.0003 19ZM12.0003 16.5C9.51498 16.5 7.50026 14.4853 7.50026 12C7.50026 9.51472 9.51498 7.5 12.0003 7.5C14.4855 7.5 16.5003 9.51472 16.5003 12C16.5003 14.4853 14.4855 16.5 12.0003 16.5ZM12.0003 14.5C13.381 14.5 14.5003 13.3807 14.5003 12C14.5003 10.6193 13.381 9.5 12.0003 9.5C10.6196 9.5 9.50026 10.6193 9.50026 12C9.50026 13.3807 10.6196 14.5 12.0003 14.5Z"/>
						</svg>
						Watch
						<span id="gamecount" class="badge">{{ lobby.games.length }}</span>
					</button>
				</li>
				<li class="app-header__menu-item">
					<button
					class="bare-button app-header__link app-header__link--button"
					@click="open('help-modal')"
					data-toggle="tooltip" data-placement="auto" title="Information on game rules and Tak communities">
						<!-- MDI Icon (Apache 2.0) - help-circle-outline - https://pictogrammers.com/library/mdi/icon/help-circle-outline/ -->
						<svg class="size--20" viewBox="0 0 24 24">
							<path d="M11,18H13V16H11V18M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,6A4,4 0 0,0 8,10H10A2,2 0 0,1 12,8A2,2 0 0,1 14,10C14,12 11,11.75 11,15H13C13,12.75 16,12.5 16,10A4,4 0 0,0 12,6Z"/>
						</svg>
						Help
					</button>
				</li>
				<li class="app-header__menu-item">
					<a class="bare-button bare-button--link app-header__link" href="/games" target="_blank"
					data-toggle="tooltip" data-placement="auto" title="Find and review old games">
						<!-- MIT Icon https://www.svgrepo.com/svg/325099/db-search -->
						<svg class="size--20" viewBox="0 0 24 24" fill="none">
							<g stroke="var(--primary-stroke-color)" stroke-width="1.8">
								<path d="M20.5 20.5L22 22" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M16 18.5C16 19.8807 17.1193 21 18.5 21C19.1916 21 19.8175 20.7192 20.2701 20.2654C20.7211 19.8132 21 19.1892 21 18.5C21 17.1193 19.8807 16 18.5 16C17.1193 16 16 17.1193 16 18.5Z" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M4 6V12C4 12 4 15 11 15C18 15 18 12 18 12V6"  fill="none" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M11 3C18 3 18 6 18 6C18 6 18 9 11 9C4 9 4 6 4 6C4 6 4 3 11 3Z"  fill="none" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M11 21C4 21 4 18 4 18V12"  fill="none" stroke-linecap="round" stroke-linejoin="round"/>
							</g>
						</svg>
						Games Database
					</a>
				</li>
				<li class="app-header__menu-item">
					<button
						class="bare-button app-header__link app-header__link--button"
						id="events-button"
						@click="showEvents"
						data-toggle="tooltip" data-placement="auto" title="View Events">
						<!-- USTA Logo -->
						<svg class="app-header__usta" inkscape:version="0.91 r13725" width="617.8125" height="508.125" viewBox="0 0 617.8125 508.125" sodipodi:docname="USTA Logo Vector.svg">
							<defs id="defs3489" />
							<g inkscape:groupmode="layer" id="layer3" inkscape:label="Board Trace" style="display:inline">
								<path class="app-header__inverse-line" style="display:inline;fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:7.19999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="M 5.5532787,216.57787 310.05806,4.6277322 611.7862,228.60997 301.72814,502.57172 Z" id="path3496" inkscape:connector-curvature="0" />
								<path class="app-header__inverse-line" style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="M 503.49727,148.08743 C 195.2903,396.13388 192.95054,396.66421 192.95054,396.66421" id="path4302" inkscape:connector-curvature="0" sodipodi:nodetypes="cc" />
								<path class="app-header__inverse-line" style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="M 95.331284,302.65369 C 400.76161,74.969262 400.76161,74.043716 400.76161,74.043716" id="path4304" inkscape:connector-curvature="0" />
								<path class="app-header__inverse-line" style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="M 114.76776,139.75751 C 411.86817,402.6127 414.64481,406.31489 414.64481,406.31489" id="path4306" inkscape:connector-curvature="0" sodipodi:nodetypes="cc" />
								<path class="app-header__inverse-line" style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.9000001;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="M 212.8716,71.267155 C 516.24124,315.03774 515.30779,314.10732 515.30779,314.10732" id="path4308" inkscape:connector-curvature="0" />
								<path style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none" d="m 136.66901,339.01175 c -1.85923,-1.79557 -3.3918,-3.27607 -3.40572,-3.29001 l -0.0253,-0.0254 0.0404,0.002 0.0405,0.002 3.34358,3.22866 c 1.83897,1.77577 3.37124,3.25537 3.40504,3.28801 l 0.0615,0.0593 -0.0398,-1.2e-4 -0.0398,-1.2e-4 -3.38042,-3.26467 z" id="path4336" inkscape:connector-curvature="0" />
								<path style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none" d="m 163.26198,178.11809 c -23.3007,-20.67411 -42.25127,-37.67763 -42.11237,-37.7856 0.1389,-0.10797 19.61961,-13.64168 43.29046,-30.07491 23.67085,-16.433234 44.35144,-30.85298 45.95686,-32.043883 l 2.91894,-2.165277 42.89561,34.31739 c 23.59258,18.87456 42.8956,34.67624 42.8956,35.11484 0,0.63628 -92.57794,70.35854 -93.28554,70.25517 -0.10706,-0.0156 -19.25886,-16.94362 -42.55956,-37.61773 z" id="path4348" inkscape:connector-curvature="0" />
								<path style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none" d="M 360.72262,185.11801 C 336.00026,165.26896 314.77733,148.2851 313.56054,147.3761 l -2.21235,-1.65272 42.52808,-31.82611 c 23.39044,-17.504358 43.67866,-33.030317 45.08492,-34.502128 1.80225,-1.886272 2.89632,-2.409881 3.70719,-1.774221 0.63269,0.49599 21.58627,16.001998 46.56348,34.457799 24.97721,18.45579 47.55571,35.19427 48.39352,36.02681 1.41152,1.40267 -3.23527,3.20454 -44.93872,36.65292 -24.75268,19.85297 -45.45701,36.17561 -46.0096,36.27253 -0.55259,0.0969 -21.2321,-16.06391 -45.95444,-35.91297 z" id="path4350" inkscape:connector-curvature="0" sodipodi:nodetypes="sscsssssscs" />
								<path style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none" d="m 401.85317,389.98279 c -6.06505,-5.46373 -28.95686,-25.89367 -50.87068,-45.39987 -21.91382,-19.50621 -39.84331,-35.88218 -39.84331,-36.39105 0,-1.63424 95.168,-77.59305 96.20898,-76.78967 18.26507,14.09616 102.31416,82.0029 102.1255,82.51142 -0.14714,0.39664 -20.88409,18.91704 -46.08209,41.15647 -25.198,22.23943 -46.87125,41.42789 -48.16279,42.64102 l -2.34824,2.2057 -11.02737,-9.93402 z" id="path4352" inkscape:connector-curvature="0" />
								<path style="fill:#7fb2f0;fill-opacity:1;fill-rule:evenodd;stroke:#35478c;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 145.74841,347.96559 c -38.48321,-36.7744 -46.574565,-44.8303 -45.789839,-45.58916 0.524239,-0.50696 24.452049,-18.26175 53.172889,-39.45508 l 52.21972,-38.53332 2.58385,2.23671 c 1.42114,1.2302 22.16919,19.43193 46.10681,40.4483 23.9376,21.01636 44.2137,38.75134 45.05796,39.41104 0.84425,0.6597 1.37762,1.33228 1.18524,1.4946 -4.0873,3.44883 -107.35845,84.69177 -107.62585,84.66877 -0.0923,-0.008 -21.20214,-20.11477 -46.91078,-44.68186 z" id="path4591" inkscape:connector-curvature="0" />
							</g>
							<g inkscape:groupmode="layer" id="layer5" inkscape:label="Stack" style="display:inline">
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 179.55601,143.92247 117.5444,-54.607238 148.08743,44.888998 -1.38832,52.29338 -109.67725,64.78825 -153.64071,-53.68169 z" id="path4359" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.9000001;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 182.33265,143.92247 152.25239,51.36783 -1.38832,57.38388 0,0 0,0 0,0" id="path4361" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 445.65061,134.66701 -111.06557,61.54884 0,0" id="path4363" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.5999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 186.96038,199.91803 -0.46277,29.61749 108.75171,71.26708 0.92554,-50.44229 -39.33572,-26.37807" id="path4365" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 296.63764,250.82309 15.73429,-6.47883 0,0" id="path4369" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.5999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 295.71209,301.26537 149.47575,-51.36783 3.23941,-51.36783 -12.4535,-7.21957" id="path4371" inkscape:connector-curvature="0" sodipodi:nodetypes="cccc" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.30000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 436.39515,191.58811 11.56933,6.9416 0,0" id="path4373" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 245.96397,268.40847 -64.09409,-32.39413 2.31386,49.97951 127.26264,68.95321 127.26264,-64.32548 1.85109,-35.63353 0.16362,-3.43592" id="path4375" inkscape:connector-curvature="0" sodipodi:nodetypes="ccccccc" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 311.44638,355.87261 0.92555,-54.14447 55.07001,-25.45253" id="path4377" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.5999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 304.50478,298.48873 7.86715,3.70219 0,0" id="path4379" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:5.9000001;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 180.01878,235.55157 8.7927,-5.0905 0,0" id="path4403" inkscape:connector-curvature="0" />
								<path `style="fill:none;fill-rule:evenodd;stroke:#ffffff;stroke-width:3.70000005;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" `d="m 303.92632,303.46354 c -8.90839,3.35511 -8.90839,3.35511 -8.90839,3.35511 l 0,0 0,0" `id="path4441" `inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#ffffff;stroke-width:3.0999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 181.63202,229.46796 c -6.36313,3.70219 -6.36313,3.70219 -6.36313,3.70219 l 0,0" id="path4443" inkscape:connector-curvature="0" />
								<path style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 247.78784,316.85362 c -32.96001,-17.87657 -60.05939,-32.55035 -60.22084,-32.6084 -0.23051,-0.0829 -2.45702,-42.77279 -2.2374,-42.89875 0.0308,-0.0177 13.27526,6.66447 29.43205,14.84924 l 29.37599,14.8814 25.57091,16.77628 c 14.064,9.22696 25.82335,16.75645 26.13189,16.73221 0.30855,-0.0243 1.8137,-0.54665 3.34478,-1.16088 4.20907,-1.68858 4.8277,-1.71445 7.70552,-0.32226 l 2.46611,1.19303 -0.19204,1.95236 c -0.10562,1.0738 -0.28148,10.46416 -0.3908,20.86747 -0.19263,18.32998 -0.33981,22.29185 -0.82688,22.2575 -0.1276,-0.009 -27.19928,-14.64264 -60.15929,-32.5192 z" id="path4536" inkscape:connector-curvature="0" />
								<path style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 314.73227,345.9967 c 0.12149,-2.12045 0.3256,-12.4183 0.45357,-22.88411 0.2303,-18.83431 0.24029,-19.03367 0.97718,-19.50925 0.40948,-0.26427 11.64279,-5.52103 24.96291,-11.68169 l 24.21841,-11.20121 35.85722,-12.33366 c 19.72148,-6.78351 35.91834,-12.27255 35.99303,-12.19786 0.17823,0.17824 -1.5007,32.34685 -1.6964,32.50327 -0.0827,0.0661 -18.84441,9.55605 -41.6928,21.08885 -22.84839,11.53281 -50.03661,25.26675 -60.41827,30.51988 l -18.87575,9.55113 0.2209,-3.85535 z" id="path4538" inkscape:connector-curvature="0" />
								<path style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 262.19615,167.5467 c -39.81397,-13.45075 -72.3895,-24.5517 -72.39005,-24.66877 -5.6e-4,-0.11707 24.19918,-11.45565 53.7772,-25.19684 l 53.77822,-24.983994 69.52353,21.059824 c 38.23794,11.58291 69.87124,21.1714 70.29622,21.30776 0.61437,0.19712 -9.71981,6.06165 -50.43385,28.62058 -28.16361,15.60497 -51.42158,28.36022 -51.68439,28.34502 -0.26281,-0.0152 -33.0529,-11.03282 -72.86688,-24.48358 z" id="path4540" inkscape:connector-curvature="0" />
								<path style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 336.65212,239.42097 c 0.12543,-3.78465 0.39875,-14.51794 0.60739,-23.85175 0.20863,-9.33381 0.40821,-17.08608 0.4435,-17.22726 0.0687,-0.27483 103.93805,-57.91472 104.09028,-57.76249 0.0498,0.0499 -0.14468,8.35159 -0.43229,18.44831 -0.28761,10.09673 -0.52519,19.97314 -0.52797,21.9476 l -0.005,3.58993 -51.35363,30.32506 c -28.2445,16.67879 -51.73538,30.56958 -52.20196,30.86842 l -0.84833,0.54337 0.22805,-6.88119 z" id="path4542" inkscape:connector-curvature="0" />
								<path style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 295.51755,234.45216 c -18.76485,-6.58859 -35.47025,-12.44128 -37.12311,-13.00598 -1.65286,-0.56471 -17.88096,-6.23192 -36.06244,-12.59381 -18.18149,-6.36188 -34.33004,-12.00182 -35.88567,-12.53319 l -2.82843,-0.96613 -0.41681,-23.82871 c -0.22924,-13.10579 -0.37021,-23.87531 -0.31326,-23.93225 0.11432,-0.11432 148.07361,49.7441 148.30809,49.97596 0.16026,0.15846 -0.5512,33.97495 -0.9087,43.19185 -0.12256,3.15989 -0.31935,5.72865 -0.43731,5.70837 -0.11795,-0.0203 -15.56752,-5.42753 -34.33236,-12.01611 z" id="path4544" inkscape:connector-curvature="0" />
								<path style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="" id="path4546" inkscape:connector-curvature="0" />
								<path style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 192.42897,237.96165 c -3.0667,-1.5538 -5.59025,-2.83951 -5.60788,-2.85715 -0.0324,-0.0323 1.28441,-0.80586 1.37182,-0.80586 0.0453,0 9.74996,6.33796 9.87127,6.44675 0.0375,0.0336 0.0375,0.0511 0,0.0473 -0.0327,-0.003 -2.5685,-1.27724 -5.63521,-2.83104 z" id="path4548" inkscape:connector-curvature="0" />
								<path style="fill:#b6b6b6;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 241.03605,261.37205 -51,-33.41488 0.0466,-11.5029 c 0.0256,-6.32659 0.14044,-11.59679 0.25519,-11.71154 0.11475,-0.11475 14.99894,4.96036 33.07597,11.27802 l 32.86733,11.48665 18.25248,12.25303 18.25248,12.25303 -0.0707,8.84884 c -0.0389,4.86686 -0.20762,14.49089 -0.375,21.38673 l -0.30434,12.5379 -51,-33.41488 z" id="path4550" inkscape:connector-curvature="0" />
								<path style="fill:#b6b6b6;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 288.54854,241.53323 c -4.64507,-3.12042 -8.41461,-5.70447 -8.37675,-5.74233 0.0913,-0.0913 24.15641,8.31116 24.15763,8.4348 10e-4,0.10503 -6.97721,3.00284 -7.19866,2.98935 -0.0752,-0.005 -3.93714,-2.5614 -8.58222,-5.68182 z" id="path4552" inkscape:connector-curvature="0" />
								<path style="fill:#dedede;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none" d="m 298.73903,288.48305 c 0.25211,-4.37522 0.45982,-14.04531 0.46159,-21.48908 l 0.003,-13.53413 7.04229,-2.97163 7.04229,-2.97163 10.44287,3.64119 c 7.84342,2.73482 10.79881,3.47851 11.87282,2.98766 0.78647,-0.35943 13.66556,-7.88744 28.62022,-16.7289 l 27.19027,-16.07539 26.76763,-9.10237 26.76764,-9.10236 -0.41251,4.75472 c -0.22688,2.6151 -0.89806,12.54039 -1.49151,22.05619 -0.59345,9.51581 -1.16705,17.38952 -1.27465,17.49713 -0.19052,0.19051 -16.43832,5.80387 -61.95719,21.40522 -12.25062,4.19883 -35.33085,12.12392 -51.2894,17.61129 -15.95854,5.48738 -29.29193,9.97705 -29.62974,9.97705 -0.33831,0 -0.40831,-3.57335 -0.15584,-7.95496 z" id="path4554" inkscape:connector-curvature="0" />
								<path style="fill:#dedede;fill-opacity:1;fill-rule:evenodd;stroke:#35478c;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 418.4904,205.16886 c 0.26777,-0.30103 17.03021,-10.15772 17.27437,-10.15772 0.31534,0 4.68417,2.58489 4.69172,2.77593 0.005,0.11556 -9.91413,3.5045 -21.74403,7.42932 -0.20625,0.0684 -0.30618,0.047 -0.22206,-0.0475 z" id="path4556" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:0.5;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="m 295.78963,304.54454 c 7.71533,-2.67375 7.73823,-2.67375 7.73823,-2.67375" id="path4562" inkscape:connector-curvature="0" />
								<path style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.19999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1" d="M 448.83603,198.58901 C 391.3836,217.85767 388.82034,219.1172 388.82034,219.1172" id="path4570" inkscape:connector-curvature="0" sodipodi:nodetypes="cc" /></g>
						</svg>
						Events
					</button>
				</li>
				<li v-show="session.playersListed" id="onlineplayers" class="app-header__menu-item">
					<button
					class="bare-button app-header__link app-header__link--button"
					@click="open('online-players-modal')"
					data-toggle="tooltip"
					title="Show active online players, and total number of online players">
						<!-- MIT Icon https://www.svgrepo.com/svg/347809/people -->
						<svg class="size--20" viewBox="0 0 24 24">
							<g stroke="var(--primary-fill-color)" stroke-width="0.6">
								<path fill-rule="evenodd" d="M3.5 8a5.5 5.5 0 118.596 4.547 9.005 9.005 0 015.9 8.18.75.75 0 01-1.5.045 7.5 7.5 0 00-14.993 0 .75.75 0 01-1.499-.044 9.005 9.005 0 015.9-8.181A5.494 5.494 0 013.5 8zM9 4a4 4 0 100 8 4 4 0 000-8z"/>
								<path d="M17.29 8c-.148 0-.292.01-.434.03a.75.75 0 11-.212-1.484 4.53 4.53 0 013.38 8.097 6.69 6.69 0 013.956 6.107.75.75 0 01-1.5 0 5.193 5.193 0 00-3.696-4.972l-.534-.16v-1.676l.41-.209A3.03 3.03 0 0017.29 8z"/>
							</g>
						</svg>
						Online <span id="onlineplayersbadge" class="badge">{{ lobby.players.length }}</span>
					</button>
				</li>
				<li class="app-header__menu-item">
					<a class="bare-button bare-button--link app-header__link" data-toggle="tooltip" data-placement="auto" title="Find players on discord" href="https://discord.gg/2xEt42X" target="_blank" rel="noopener noreferrer">
						<!-- Apache Icon https://www.svgrepo.com/svg/504277/discord -->
						<svg viewBox="0 0 192 192" fill="none">
							<g fill="none" stroke="var(--primary-fill-color)">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="12" d="m68 138-8 16c-10.19-4.246-20.742-8.492-31.96-15.8-3.912-2.549-6.284-6.88-6.378-11.548-.488-23.964 5.134-48.056 19.369-73.528 1.863-3.334 4.967-5.778 8.567-7.056C58.186 43.02 64.016 40.664 74 39l6 11s6-2 16-2 16 2 16 2l6-11c9.984 1.664 15.814 4.02 24.402 7.068 3.6 1.278 6.704 3.722 8.567 7.056 14.235 25.472 19.857 49.564 19.37 73.528-.095 4.668-2.467 8.999-6.379 11.548-11.218 7.308-21.769 11.554-31.96 15.8l-8-16m-68-8s20 10 40 10 40-10 40-10"/>
								<ellipse cx="71" cy="101" rx="13" ry="15" fill="var(--primary-fill-color)" />
								<ellipse cx="121" cy="101" rx="13" ry="15" fill="var(--primary-fill-color)" />
							</g>
						</svg>
						Find Players
					</a>
				</li>
				<li v-if="fullscreenButton" class="app-header__menu-item">
					<button title="Toggle Fullscreen" class="bare-button app-header__link app-header__link--button" @click="togglefs()"><svg class="size--20" viewBox="0 0 32 32" fill="none" stroke="currentcolor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M4 12 L12 12 12 4 M20 4 L20 12 28 12 M4 20 L12 20 12 28 M28 20 L20 20 20 28" fill="none"/></svg></button>
				</li>
			</ul>
		</nav>
	</header>
</template>

<style scoped>
.app-header {
	width: 100vw;
	min-height: 36px;
	height: 36px;
	position: absolute;
	z-index: 22;
	background-color: var(--primary-bg-color);
	font: 14px/24px arial;
	overflow: hidden;
	border-bottom: 1px solid var(--primary-border-color);
	box-shadow: 0px 0px 3px var(--box-shadow-color);
}
.app-header__menu {
	list-style-type: none;
	margin: 0;
	padding: 0;
}
.app-header__menu-item {
	margin: 0 .5rem;
	overflow: hidden;
}
.app-header__menu-toggle {
	display: none;
}
.app-header__link--button {
	display: flex;
	align-items: center;
	gap: 4px;
	justify-content: center;
	color: var(--primary-font-color);
}
.app-header__usta {
	width: 25px;
	height: 25px;
}
.dark-theme .app-header__inverse-line {
	stroke: var(--primary-font-color-50) !important;
}
.app-header__login {
	white-space: nowrap;
	width: 80px;
	margin: 3px 4px;
}
.app-header__count {
	padding: 7px 7px;
}
.app-header__count--players {
	outline: 1px solid var(--primary-font-color-50);
}
.app-header__count--private {
	background-color: #d52929;
	outline: 1px solid #d52929 !important;
}

/* narrower windows: the menu folds behind a button */
@media (max-width: 1290px) {
	.app-header__menu {
		flex-direction: column;
		width: 100%;
		justify-content: center;
		align-items: center;
		z-index: 999;
		background-color: var(--primary-bg-color);
	}
	.app-header__nav {
		width: 100vw;
		max-height: calc(100vh - 80px);
		overflow-y: scroll;
	}
	.app-header__menu-toggle {
		display: block;
	}
	.app-header__menu-item {
		display: flex;
		justify-content: center;
		margin: 0;
		padding: 0.5em 0;
		width: 100%;
		color: var(--primary-font-color);
	}
	.app-header__menu-item:not(:last-child) {
		border-bottom: 1px solid #444;
	}
	.app-header__link {
		width: 100%;
		text-align: center;
	}
	.app-header__actions {
		flex: 80%;
	}
}
</style>
