<script setup lang="ts">
// One table's seeks: accept one, or withdraw your own
import Button from '../../shared/ui/Button.vue';
import {useLobbyStore, type ListedSeek}from './store.ts';
import {useSessionStore}from '../session/store.ts';
import {describe, ratingAgainst}from './format.ts';
import ChallengeIcon from '../../shared/icons/ChallengeIcon.vue';
import DeleteIcon from '../../shared/icons/DeleteIcon.vue';
import EllipsisIcon from '../../shared/icons/EllipsisIcon.vue';
import Menu from '../../shared/ui/Menu.vue';

defineProps<{
	seeks: ListedSeek[];
	// the row shown when there are none
	none: string;
}>();

const lobby = useLobbyStore();
const session = useSessionStore();

const ARROWS = {up: '↑', down: '↓', equal: '≈'};

function mine(s: ListedSeek){
	return s.player.toLowerCase() === (session.name ?? '').toLowerCase();
}

// the circle's halves, and the color you would play
function colors(s: ListedSeek){
	const seeker = s.color === 'W' ? 'white' : s.color === 'B' ? 'black' : '';
	const yours = !seeker ? 'random' : mine(s) ? seeker : seeker === 'white' ? 'black' : 'white';
	return {left: seeker || 'white', right: seeker || 'black', yours};
}

// rating comparison, for others' seeks when you're not a guest
function versus(s: ListedSeek){
	if(!s.rating || mine(s) || (session.name ?? '').startsWith('Guest')){return null;}
	return ratingAgainst(s.rating, lobby.ratingToCompare);
}

function choose(s: ListedSeek){
	if(mine(s)){lobby.withdrawSeek();}
	else{lobby.acceptSeek(s.id);}
}
</script>

<template>
	<tr v-for="s in seeks" :key="s.id" :class="['seek' + s.id, {'lobby-table__row--private': !!s.opponent}]">
		<td data-toggle="tooltip" :title="mine(s) ? 'Remove seek' : 'Challenge ' + s.player" @click="choose(s)">
			<Button variant="transparent"><DeleteIcon v-if="mine(s)" /><ChallengeIcon v-else /></Button>
		</td>
		<td data-toggle="tooltip" :title="'Your color will be ' + colors(s).yours">
			<svg class="lobby-table__color" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" stroke-width="2" :fill="colors(s).left"></circle><clipPath id="g-clip"><rect height="16" width="8" x="8" y="0"></rect></clipPath><circle cx="8" cy="8" r="6" stroke-width="2" :fill="colors(s).right" clip-path="url(#g-clip)"></circle></svg>
		</td>
		<td class="lobby-table__seeker" data-toggle="tooltip" :title="mine(s) ? 'Remove seek' : 'Challenge ' + s.player" @click="choose(s)">
			<Button variant="transparent" class="lobby-table__seek-button"><span class="lobby-table__name">{{ s.player }}</span></Button>
		</td>
		<td class="text-align--right" data-toggle="tooltip" :title="versus(s)?.text ?? ''"><span v-if="versus(s)" :class="'lobby-table__rating--' + versus(s)!.mark">{{ ARROWS[versus(s)!.mark] }}</span> {{ s.rating || '' }}</td>
		<td><span class="badge">{{ s.size }}x{{ s.size }}</span></td>
		<td class="lobby-table__time" data-toggle="tooltip" :title="describe(s).timeTip">{{ describe(s).time }}<template v-if="describe(s).extra"><br>{{ describe(s).extra }}</template></td>
		<td class="lobby-table__rules" :data-toggle="describe(s).rules.tips.length ? 'tooltip' : undefined" :data-html="describe(s).rules.tips.length ? 'true' : undefined" :title="describe(s).rules.tips.join('<br>') || undefined"><template v-for="(line, i) in describe(s).rules.lines" :key="line"><br v-if="i">{{ line }}</template></td>
		<td class="hide--sm" data-toggle="tooltip" :title="describe(s).type.tip">{{ describe(s).type.name }}</td>
		<td class="text-align--right hide--md" style="width: 40px;" data-toggle="tooltip" data-placement="left" title="Game details">
			<Menu :id="'seek-' + s.id + '-menu'" :aria-labelledby="'seek-' + s.id">
				<template #toggle="toggle">
					<Button :id="'seek-' + s.id" variant="transparent" v-bind="toggle" class="dropdown-toggle"><EllipsisIcon /></Button>
				</template>
				<span class="dropdown-item lobby-table__time-menu" style="display: none;"><strong>Time Control:</strong> {{ describe(s).time }}</span>
				<span v-if="describe(s).extra" class="dropdown-item lobby-table__time-menu" style="display: none;"><strong>Extra Time:</strong> {{ describe(s).extra }}</span>
				<span v-for="[label, value] in describe(s).rules.menu" :key="label" class="dropdown-item lobby-table__rules-menu" style="display: none;"><strong>{{ label }}</strong> {{ value }}</span>
				<span class="dropdown-item"><strong>Game Type:</strong> {{ describe(s).type.tip }}</span>
			</Menu>
		</td>
	</tr>
	<tr v-if="!seeks.length"><td colspan="9">{{ none }}</td></tr>
</template>
