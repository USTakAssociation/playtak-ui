<script setup lang="ts">
// One table's seeks: accept one, or withdraw your own
import {useLobbyStore, type ListedSeek}from './store.ts';
import {describe, ratingAgainst}from './format.ts';
import {challengeIcon, deleteIcon, ellipsisIcon}from '../../shared/icons.ts';
import {useTooltips}from '../../shared/ui/tooltips.ts';

defineProps<{
	seeks: ListedSeek[];
	// the row shown when there are none
	none: string;
}>();

const lobby = useLobbyStore();
useTooltips();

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
</script>

<template>
	<tr v-for="s in seeks" :key="s.id" :class="['seek' + s.id, {privateseek: !!s.opponent}]">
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
		<td class="time-rule" data-toggle="tooltip" :title="describe(s).timeTip">{{ describe(s).time }}<template v-if="describe(s).extra"><br>{{ describe(s).extra }}</template></td>
		<td class="rules-col rules-rule" :data-toggle="describe(s).rules.tips.length ? 'tooltip' : undefined" :data-html="describe(s).rules.tips.length ? 'true' : undefined" :title="describe(s).rules.tips.join('<br>') || undefined"><template v-for="(line, i) in describe(s).rules.lines" :key="line"><br v-if="i">{{ line }}</template></td>
		<td class="hide-sm" data-toggle="tooltip" :title="describe(s).type.tip">{{ describe(s).type.name }}</td>
		<td class="right hide-md" style="width: 40px;" data-toggle="tooltip" data-placement="left" title="Game details">
			<div class="dropdown">
				<button :id="'seek-' + s.id" class="btn btn-transparent dropdown-toggle" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" v-html="ellipsisIcon"></button>
				<div :id="'seek-' + s.id + '-menu'" class="dropdown-menu" :aria-labelledby="'seek-' + s.id">
					<span class="dropdown-item time-rule-menu" style="display: none;"><strong>Time Control:</strong> {{ describe(s).time }}</span>
					<span v-if="describe(s).extra" class="dropdown-item time-rule-menu" style="display: none;"><strong>Extra Time:</strong> {{ describe(s).extra }}</span>
					<span v-for="[label, value] in describe(s).rules.menu" :key="label" class="dropdown-item rules-rule-menu" style="display: none;"><strong>{{ label }}</strong> {{ value }}</span>
					<span class="dropdown-item"><strong>Game Type:</strong> {{ describe(s).type.tip }}</span>
				</div>
			</div>
		</td>
	</tr>
	<tr v-if="!seeks.length"><td colspan="9">{{ none }}</td></tr>
</template>
