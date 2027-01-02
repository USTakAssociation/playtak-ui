<script setup lang="ts">
// The games search: an ID or IDs, the players, result, size, komi, type, the days, and mirror (the players and the
// result matched from either side).
// It opens on the search shown and sends a new one; the page puts it in the URL.
import {computed, ref, watch}from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import Field from '../../shared/ui/Field.vue';
import Input from '../../shared/ui/Input.vue';
import Select from '../../shared/ui/Select.vue';
import Checkbox from '../../shared/ui/Checkbox.vue';
import DateRange from '../../shared/ui/DateRange.vue';
import Button from '../../shared/ui/Button.vue';
import {hideDialog, openDialogs}from '../../shared/ui/dialogs.ts';
import {emptySearch, validId, type Search}from './api.ts';

const {search} = defineProps<{search: Search}>();
const emit = defineEmits<{find: [search: Search]}>();

const ID = 'games-search';
const form = ref(emptySearch());
// each opening starts from the search shown
watch(() => openDialogs.has(ID), (open) => {
	if(open){form.value = {...search};}
});

const idOk = computed(() => validId(form.value.id.trim()));

function find(){
	if(!idOk.value){return;}
	const trimmed = Object.fromEntries(Object.entries(form.value).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
	emit('find', trimmed as unknown as Search);
	hideDialog(ID);
}

// half flats, shown in flats as Create Game does
const KOMIS = ['0', '½', '1', '1½', '2', '2½', '3', '3½', '4'];

const RESULTS = [
	{group: 'White wins', options: [['X-0', 'Any win'], ['R-0', 'Road win'], ['F-0', 'Flat win'], ['1-0', 'Win by default']]},
	{group: 'Black wins', options: [['0-X', 'Any win'], ['0-R', 'Road win'], ['0-F', 'Flat win'], ['0-1', 'Win by default']]},
	{group: 'Draw', options: [['1/2-1/2', 'Draw']]}
];
</script>

<template>
	<AppDialog :id="ID" size="md">
		<template #title>Search games</template>
		<form class="games-search" @submit.prevent="find">
			<Field label="Game ID" for="games-search-id">
				<Input id="games-search-id" v-model="form.id" :class="{'is-invalid': !idOk}" placeholder="123, 100-200 or 1,2,3" aria-describedby="games-search-id-help" />
				<small id="games-search-id-help" class="games-search__help" :class="{'games-search__help--error': !idOk}">One ID, a range (100-200) or a list (1,2,3)</small>
			</Field>
			<div class="games-search__pair games-search__pair--tight">
				<Field label="White" for="games-search-white">
					<Input id="games-search-white" v-model="form.player_white" placeholder="name" />
				</Field>
				<Field label="Black" for="games-search-black">
					<Input id="games-search-black" v-model="form.player_black" placeholder="name" />
				</Field>
			</div>
			<small class="games-search__help games-search__help--spaced">% matches any letters: bcr%, %bot or %cre%</small>
			<div class="games-search__pair">
				<Field label="Result" for="games-search-result">
					<Select id="games-search-result" v-model="form.game_result">
						<option value="">Any</option>
						<optgroup v-for="r in RESULTS" :key="r.group" :label="r.group">
							<option v-for="[value, label] in r.options" :key="value" :value>{{ value }} ({{ label }})</option>
						</optgroup>
					</Select>
				</Field>
				<Field label="Size" for="games-search-size">
					<Select id="games-search-size" v-model="form.size">
						<option value="">Any</option>
						<option v-for="n in [3, 4, 5, 6, 7, 8]" :key="n" :value="String(n)">{{ n }}x{{ n }}</option>
					</Select>
				</Field>
				<Field label="Komi" for="games-search-komi">
					<Select id="games-search-komi" v-model="form.komi">
						<option value="">Any</option>
						<option v-for="(label, half) in KOMIS" :key="half" :value="String(half)">{{ label }}</option>
					</Select>
				</Field>
				<Field label="Type" for="games-search-type">
					<Select id="games-search-type" v-model="form.type">
						<option value="">Any</option>
						<option value="normal">Normal</option>
						<option value="tournament">Tournament</option>
						<option value="unrated">Unrated</option>
					</Select>
				</Field>
			</div>
			<DateRange id="games-search-dates" v-model:from="form.from" v-model:to="form.to" label="Dates (UTC)" />
			<Checkbox id="games-search-mirror" v-model="form.mirror" label="Mirror: also match the players and the result the other way round, White as Black" />
			<div class="display--flex justify-content--space-between gap--8 margin-top--16">
				<Button pill type="button" @click="form = emptySearch()">Clear</Button>
				<span class="display--flex gap--8">
					<Button pill type="button" @click="hideDialog(ID)">Cancel</Button>
					<Button variant="primary" pill type="submit" :disabled="!idOk">Search</Button>
				</span>
			</div>
		</form>
	</AppDialog>
</template>

<style scoped>
.games-search__pair {
	display: flex;
	gap: 16px;
}
.games-search__pair > * {
	flex: 1;
}
.games-search__help {
	display: block;
	margin-top: 4px;
	color: var(--secondary-stroke-color);
}
/* the players' hint sits under both boxes */
.games-search__pair--tight .form-group {
	margin-bottom: 0;
}
.games-search__help--spaced {
	margin-bottom: 1rem;
}
.games-search__help--error {
	color: #d52929;
}
</style>
