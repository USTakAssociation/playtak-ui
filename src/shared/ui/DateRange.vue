<script setup lang="ts">
// A date range in one field, as Material's: start and end typed (yyyy-mm-dd), or picked from a calendar that
// takes a click for the start and one for the end. Days are UTC dates, given as yyyy-mm-dd, '' for none.
import {computed, onBeforeUnmount, ref, useTemplateRef, watch}from 'vue';

const {id, label} = defineProps<{id: string; label: string}>();
const from = defineModel<string>('from', {required: true});
const to = defineModel<string>('to', {required: true});

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
// a real day, written as one
type Day = string;
const isDay = (text: string) => DAY_RE.test(text) && !isNaN(Date.parse(text + 'T00:00:00Z'))
	&& new Date(text + 'T00:00:00Z').toISOString().startsWith(text);
const dayOf = (y: number, m: number, d: number): Day => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const today = new Date().toISOString().slice(0, 10);

// what's typed, kept apart from the model until it's a day (or empty)
const typed = ref({from: from.value, to: to.value});
const bad = computed(() => ({
	from: Boolean(typed.value.from) && !isDay(typed.value.from),
	to: Boolean(typed.value.to) && !isDay(typed.value.to)
}));
function type(which: 'from' | 'to', text: string){
	typed.value[which] = text.trim();
	if(!typed.value[which] || isDay(typed.value[which])){(which === 'from' ? from : to).value = typed.value[which];}
}
// the model set from outside (opening the dialog, Clear, a pick) shows in the boxes
watch(from, (day) => {typed.value.from = day;});
watch(to, (day) => {typed.value.to = day;});

// the calendar: the month shown, and the day hovered while the end is picked
const open = ref(false);
const month = ref({y: 0, m: 0});
const hover = ref<Day>('');
const root = useTemplateRef<HTMLElement>('root');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function toggle(){
	if(open.value){
		close();
		return;
	}
	const start = from.value || to.value || today;
	month.value = {y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1};
	open.value = true;
	document.addEventListener('mousedown', outside);
}
function close(){
	open.value = false;
	hover.value = '';
	document.removeEventListener('mousedown', outside);
}
function outside(event: MouseEvent){
	if(!root.value?.contains(event.target as Node)){close();}
}
onBeforeUnmount(close);

function step(by: number){
	const d = new Date(Date.UTC(month.value.y, month.value.m + by, 1));
	month.value = {y: d.getUTCFullYear(), m: d.getUTCMonth()};
}

// the month's weeks, Sunday first; days of other months are blanks
const weeks = computed(() => {
	const {y, m} = month.value;
	const first = new Date(Date.UTC(y, m, 1)).getUTCDay();
	const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
	const cells: (Day | '')[] = [...Array(first).fill(''), ...Array.from({length: days}, (_, i) => dayOf(y, m, i + 1))];
	while(cells.length % 7){cells.push('');}
	return Array.from({length: cells.length / 7}, (_, w) => cells.slice(w * 7, w * 7 + 7));
});

// picking the end: a start is set and no end yet
const pickingEnd = computed(() => Boolean(from.value) && !to.value);
function pick(day: Day){
	if(!pickingEnd.value || day < from.value){
		from.value = day;
		to.value = '';
	}
	else{
		to.value = day;
		close();
	}
}
const end = () => to.value || (pickingEnd.value ? hover.value : '');
const inRange = (day: Day) => Boolean(from.value && end() && day > from.value && day < end());

// "Jan 1, 2024", as the calendar's title reads it
const longDay = (day: Day) => new Date(day + 'T00:00:00Z').toLocaleDateString(undefined, {timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric'});
</script>

<template>
	<div ref="root" class="date-range" @keydown.esc.stop="open && close()">
		<label :for="id + '-from'" class="date-range__label">{{ label }}</label>
		<div class="date-range__field form-control" :class="{'date-range__field--bad': bad.from || bad.to}">
			<input :id="id + '-from'" class="date-range__input" :value="typed.from" placeholder="Start" aria-label="Start date" maxlength="10" autocomplete="off" @input="type('from', ($event.target as HTMLInputElement).value)">
			<span class="date-range__dash" aria-hidden="true">–</span>
			<input :id="id + '-to'" class="date-range__input" :value="typed.to" placeholder="End" aria-label="End date" maxlength="10" autocomplete="off" @input="type('to', ($event.target as HTMLInputElement).value)">
			<button type="button" class="date-range__toggle" :aria-expanded="open" aria-label="Pick the dates on a calendar" title="Pick the dates on a calendar" @click="toggle">
				<!-- Material's date_range icon -->
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11h2v2H7v-2zm14-5v14c0 1.1-.9 2-2 2H5a2 2 0 0 1-2-2l.01-14c0-1.1.88-2 1.99-2h1V2h2v2h8V2h2v2h1c1.1 0 2 .9 2 2zM5 8h14V6H5v2zm14 12V10H5v10h14zm-4-7h2v-2h-2v2zm-4 0h2v-2h-2v2z" /></svg>
			</button>
		</div>
		<small class="date-range__help" :class="{'date-range__help--bad': bad.from || bad.to}">yyyy-mm-dd, in UTC; either end may be left open</small>
		<div v-if="open" class="date-range__calendar" role="dialog" :aria-label="label">
			<div class="date-range__month">
				<button type="button" class="date-range__step" aria-label="Previous month" @click="step(-1)">‹</button>
				<span>{{ MONTHS[month.m] }} {{ month.y }}</span>
				<button type="button" class="date-range__step" aria-label="Next month" @click="step(1)">›</button>
			</div>
			<p class="date-range__hint">{{ pickingEnd ? 'Pick the end' : 'Pick the start' }}</p>
			<table class="date-range__days">
				<thead><tr><th v-for="(d, i) in ['S', 'M', 'T', 'W', 'T', 'F', 'S']" :key="i" scope="col">{{ d }}</th></tr></thead>
				<tbody>
					<tr v-for="(week, w) in weeks" :key="w">
						<td v-for="(day, i) in week" :key="i" :class="{'date-range__cell--in': day && inRange(day), 'date-range__cell--from': day && day === from && end(), 'date-range__cell--to': day && day === end() && from}">
							<button
								v-if="day" type="button" class="date-range__day"
								:class="{'date-range__day--end': day === from || day === end(), 'date-range__day--today': day === today}"
								:aria-label="longDay(day)" :aria-pressed="day === from || day === to"
								@click="pick(day)" @mouseenter="hover = day"
							>{{ Number(day.slice(8)) }}</button>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>

<style scoped>
.date-range {
	position: relative;
	margin-bottom: 1rem;
}
.date-range__label {
	display: block;
}
.date-range__field {
	display: flex;
	align-items: center;
	gap: 4px;
	padding-right: 4px;
}
.date-range__field--bad {
	border-color: #d52929;
}
.date-range__input {
	width: 7.5em;
	min-width: 0;
	border: none;
	padding: 0;
	background: none;
	color: inherit;
	font: inherit;
	outline: none;
}
.date-range__dash {
	color: var(--secondary-stroke-color);
}
.date-range__toggle {
	display: inline-flex;
	margin-left: auto;
	border: none;
	padding: 4px;
	background: none;
	cursor: pointer;
}
.date-range__toggle svg {
	width: 20px;
	height: 20px;
	fill: var(--primary-fill-color);
}
.date-range__help {
	display: block;
	margin-top: 4px;
	color: var(--secondary-stroke-color);
}
.date-range__help--bad {
	color: #d52929;
}
.date-range__calendar {
	position: absolute;
	z-index: 5;
	top: 100%;
	left: 0;
	padding: 12px;
	border: 1px solid var(--primary-border-color);
	border-radius: 8px;
	background-color: var(--primary-bg-color);
	box-shadow: 0 4px 16px var(--box-shadow-color);
	color: var(--primary-font-color);
}
.date-range__month {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-weight: bold;
}
.date-range__step {
	border: none;
	padding: 0 10px;
	background: none;
	color: inherit;
	font-size: 20px;
	cursor: pointer;
}
.date-range__hint {
	margin: 4px 0;
	font-size: var(--font-size-sm);
	color: var(--secondary-stroke-color);
	text-align: center;
}
.date-range__days {
	border-collapse: collapse;
}
.date-range__days th {
	width: 36px;
	font-weight: normal;
	font-size: var(--font-size-sm);
	text-align: center;
	color: var(--secondary-stroke-color);
}
.date-range__days td {
	padding: 1px 0;
	text-align: center;
}
/* the range's band: from the start's middle to the end's */
.date-range__cell--in {
	background-color: color-mix(in srgb, var(--primary-color) 20%, transparent);
}
.date-range__cell--from {
	background: linear-gradient(to right, transparent 50%, color-mix(in srgb, var(--primary-color) 20%, transparent) 50%);
}
.date-range__cell--to {
	background: linear-gradient(to left, transparent 50%, color-mix(in srgb, var(--primary-color) 20%, transparent) 50%);
}
.date-range__cell--from.date-range__cell--to {
	background: none;
}
.date-range__day {
	width: 32px;
	height: 32px;
	border: 1px solid transparent;
	border-radius: 50%;
	background: none;
	color: inherit;
	cursor: pointer;
}
.date-range__day:hover {
	background-color: color-mix(in srgb, var(--primary-color) 15%, transparent);
}
.date-range__day--today {
	border-color: var(--secondary-stroke-color);
}
.date-range__day--end {
	background-color: var(--primary-color);
	color: #fff;
}
.date-range__day--end:hover {
	background-color: var(--primary-color);
}
</style>
