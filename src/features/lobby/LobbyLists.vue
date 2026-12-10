<script setup lang="ts">
// The seek, game and online lists in the old dialogs' tables, and their counts in the header.
import {onMounted, onUpdated}from 'vue';
import {useLobbyStore, type ListedGame, type ListedSeek}from './store.ts';
import {extraTime, gameType, ratingAgainst, rules, timeControl, timeTip}from './format.ts';
import {challengeIcon, deleteIcon, ellipsisIcon, messageIcon, watchIcon}from '../../shared/icons.ts';

// main.js: whether help texts show as tooltips
declare const hovertext: boolean;
declare const $: (selector: string) => {tooltip(options: object): void};

const lobby = useLobbyStore();

const ARROWS = {up: '↑', down: '↓', equal: '≈'};

function mine(s: ListedSeek){
	return s.player.toLowerCase() === lobby.me.toLowerCase();
}

// the circle's halves, and the color you would play
function colors(s: ListedSeek){
	const seeker = s.color === 'W' ? 'white' : s.color === 'B' ? 'black' : '';
	const yours = !seeker ? 'random' : mine(s) ? seeker : seeker === 'white' ? 'black' : 'white';
	return {left: seeker || 'white', right: seeker || 'black', yours};
}

// an arrow and a sentence against your rating, for another player's seek when you are not a guest
function versus(s: ListedSeek){
	if(!s.rating || mine(s) || lobby.me.startsWith('Guest')){return null;}
	return ratingAgainst(s.rating, lobby.ratingToCompare);
}

function choose(s: ListedSeek){
	if(mine(s)){lobby.withdrawSeek();}
	else{lobby.acceptSeek(s.id);}
}

function details(g: ListedSeek | ListedGame){
	return {time: timeControl(g), extra: extraTime(g), timeTip: timeTip(g), rules: rules(g), type: gameType(g)};
}

// Bootstrap's tooltips for the new rows
function tooltips(){
	// main.js may not have run yet, when Vue mounts first
	if(typeof hovertext !== 'undefined' && hovertext){$('[data-toggle="tooltip"]').tooltip({container: 'body', trigger: 'hover'});}
}
onMounted(tooltips);
onUpdated(tooltips);
</script>

<template>
	<Teleport to="#seeks">
		<span id="seekcount" :class="['seekbadge', {'seek-badge': lobby.hasPrivateSeek}]">{{ lobby.playerSeeks.length }}</span><span id="seekcountbot">{{ lobby.botSeeks.length }}</span>
	</Teleport>
	<Teleport to="#gamecount">{{ lobby.games.length }}</Teleport>
	<Teleport to="#onlineplayersbadge">{{ lobby.players.length }}</Teleport>

	<template v-for="[list, seeks, none] in ([['#seeklist', lobby.playerSeeks, 'No Player Games Currently Available'], ['#seeklistbot', lobby.botSeeks, 'No Bot Games Currently Available']] as const)" :key="list">
		<Teleport :to="list">
			<tr v-for="s in seeks" :key="s.id" :class="['seek' + s.id, {privateseek: s.opponent}]">
				<td data-toggle="tooltip" :title="mine(s) ? 'Remove seek' : 'Challenge ' + s.player" @click="choose(s)">
					<button class="btn btn-transparent" v-html="mine(s) ? deleteIcon : challengeIcon"></button>
				</td>
				<td data-toggle="tooltip" :title="'Your color will be ' + colors(s).yours">
					<svg class="colourcircle" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" stroke-width="2" :fill="colors(s).left"></circle><clipPath id="g-clip"><rect height="16" width="8" x="8" y="0"></rect></clipPath><circle cx="8" cy="8" r="6" stroke-width="2" :fill="colors(s).right" clip-path="url(#g-clip)"></circle></svg>
				</td>
				<td class="seek-player" data-toggle="tooltip" :title="mine(s) ? 'Remove seek' : 'Challenge ' + s.player" @click="choose(s)">
					<button class="btn btn-transparent seek-button"><span class="playername">{{ s.player }}</span></button>
				</td>
				<td class="right" data-toggle="tooltip" :title="versus(s)?.text ?? ''"><span v-if="versus(s)" :class="'rating' + versus(s)!.mark">{{ ARROWS[versus(s)!.mark] }}</span> {{ s.rating || '' }}</td>
				<td><span class="badge">{{ s.size }}x{{ s.size }}</span></td>
				<td class="time-rule" data-toggle="tooltip" :title="details(s).timeTip">{{ details(s).time }}<template v-if="details(s).extra"><br>{{ details(s).extra }}</template></td>
				<td class="rules-col rules-rule" :data-toggle="details(s).rules.tips.length ? 'tooltip' : undefined" :data-html="details(s).rules.tips.length ? 'true' : undefined" :title="details(s).rules.tips.join('<br>') || undefined"><template v-for="(line, i) in details(s).rules.lines" :key="line"><br v-if="i">{{ line }}</template></td>
				<td class="hide-sm" data-toggle="tooltip" :title="details(s).type.tip">{{ details(s).type.name }}</td>
				<td class="right hide-md" style="width: 40px;" data-toggle="tooltip" data-placement="left" title="Game details">
					<div class="dropdown">
						<button :id="'seek-' + s.id" class="btn btn-transparent dropdown-toggle" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" v-html="ellipsisIcon"></button>
						<div :id="'seek-' + s.id + '-menu'" class="dropdown-menu" :aria-labelledby="'seek-' + s.id">
							<span class="dropdown-item time-rule-menu" style="display: none;"><strong>Time Control:</strong> {{ details(s).time }}</span>
							<span v-if="details(s).extra" class="dropdown-item time-rule-menu" style="display: none;"><strong>Extra Time:</strong> {{ details(s).extra }}</span>
							<span v-for="[label, value] in details(s).rules.menu" :key="label" class="dropdown-item rules-rule-menu" style="display: none;"><strong>{{ label }}</strong> {{ value }}</span>
							<span class="dropdown-item"><strong>Game Type:</strong> {{ details(s).type.tip }}</span>
						</div>
					</div>
				</td>
			</tr>
			<tr v-if="!seeks.length"><td colspan="9">{{ none }}</td></tr>
		</Teleport>
	</template>

	<Teleport to="#gamelist">
		<tr v-for="g in lobby.games" :key="g.id" :class="'game' + g.id">
			<td data-toggle="tooltip" title="Watch game" @click="lobby.observe(g)">
				<button class="btn btn-transparent" v-html="watchIcon"></button>
			</td>
			<td class="watch-players" @click="lobby.observe(g)">
				<!-- one .watch-player per player, each kept on one line; phones stack them and shorten long names -->
				<button class="btn btn-transparent" data-toggle="tooltip" title="Watch game"><span class="watch-player"><span data-toggle="tooltip" title="rating">{{ g.whiteRating || '' }}</span> <span class="playernamegame" :title="g.white">{{ g.white }}</span></span> <span class="watch-player">vs <span class="playernamegame" :title="g.black">{{ g.black }}</span> <span data-toggle="tooltip" title="rating">{{ g.blackRating || '' }}</span></span></button>
			</td>
			<td><span class="badge">{{ g.size }}x{{ g.size }}</span></td>
			<td class="time-rule" data-toggle="tooltip" :title="details(g).timeTip">{{ details(g).time }}<template v-if="details(g).extra"><br>{{ details(g).extra }}</template></td>
			<td class="rules-col rules-rule" :data-toggle="details(g).rules.tips.length ? 'tooltip' : undefined" :data-html="details(g).rules.tips.length ? 'true' : undefined" :title="details(g).rules.tips.join('<br>') || undefined"><template v-for="(line, i) in details(g).rules.lines" :key="line"><br v-if="i">{{ line }}</template></td>
			<td class="hide-sm" data-toggle="tooltip" :title="details(g).type.tip">{{ details(g).type.name }}</td>
			<td class="right hide-md" style="width: 40px;" data-toggle="tooltip" data-placement="left" title="Game details">
				<div class="dropdown">
					<button :id="'game-' + g.id" class="btn btn-transparent dropdown-toggle" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" v-html="ellipsisIcon"></button>
					<div :id="'game-' + g.id + '-menu'" class="dropdown-menu" :aria-labelledby="'game-' + g.id">
						<span class="dropdown-item time-rule-menu" style="display: none;"><strong>Time Control:</strong> {{ details(g).time }}</span>
						<span v-if="details(g).extra" class="dropdown-item time-rule-menu" style="display: none;"><strong>Extra Time:</strong> {{ details(g).extra }}</span>
						<span v-for="[label, value] in details(g).rules.menu" :key="label" class="dropdown-item rules-rule-menu" style="display: none;"><strong>{{ label }}</strong> {{ value }}</span>
						<span class="dropdown-item"><strong>Game Type:</strong> {{ details(g).type.tip }}</span>
					</div>
				</div>
			</td>
		</tr>
	</Teleport>

	<Teleport to="#online-list">
		<template v-for="p in lobby.players" :key="p">
			<tr v-if="p !== lobby.me">
				<td><a :href="'ratings.html#' + p" target="_blank" data-toggle="tooltip" :title="'Click to see ' + p + '\'s rating'">{{ p }}</a></td>
				<!-- shortcut: the buttons sit in the row outside any cell, as the old list's markup ended up; the dialog's look depends on it, so put them in the cell when that dialog is redesigned -->
				<td></td>
				<button class="btn btn-transparent" data-toggle="tooltip" :title="'Challenge ' + p" @click="lobby.challenge(p)" v-html="challengeIcon"></button>
				<button class="btn btn-transparent" data-toggle="tooltip" :title="'Message ' + p" @click="lobby.message(p)" v-html="messageIcon"></button>
			</tr>
		</template>
	</Teleport>
</template>
