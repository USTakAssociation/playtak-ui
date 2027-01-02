<script setup lang="ts">
// A list's pager, as Material lays one out: rows per page, the rows shown ("101–200 of 250"), and first,
// previous, next and last. It asks for a page or a size; the caller loads it.
import Button from './Button.vue';
import Select from './Select.vue';

const {list, sizes, disabled = false} = defineProps<{
	// a page of a list, as the API pages them: page from 1
	list: {page: number; perPage: number; total: number; totalPages: number};
	sizes: number[];
	// while a page loads
	disabled?: boolean;
}>();
const emit = defineEmits<{page: [page: number]; size: [size: number]}>();

const range = () => list.total
	? `${(list.page - 1) * list.perPage + 1}–${Math.min(list.page * list.perPage, list.total)} of ${list.total.toLocaleString()}` : '0 of 0';

// Material's page icons
const buttons = () => [
	{label: 'First page', page: 1, off: list.page <= 1, path: 'M18.41 16.59 13.82 12l4.59-4.59L17 6l-6 6 6 6zM6 6h2v12H6z'},
	{label: 'Previous page', page: list.page - 1, off: list.page <= 1, path: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z'},
	{label: 'Next page', page: list.page + 1, off: list.page >= list.totalPages, path: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z'},
	{label: 'Last page', page: list.totalPages, off: list.page >= list.totalPages, path: 'M5.59 7.41 10.18 12l-4.59 4.59L7 18l6-6-6-6zM16 6h2v12h-2z'}
];
</script>

<template>
	<nav class="pager display--flex justify-content--end align-items--center flex-wrap--wrap gap--16" aria-label="Pages">
		<label class="display--flex align-items--center gap--8">
			Rows per page
			<Select :model-value="list.perPage" class="pager__size" @update:model-value="(size) => emit('size', Number(size))">
				<option v-for="size in sizes" :key="size" :value="size">{{ size }}</option>
			</Select>
		</label>
		<span class="pager__range">{{ range() }}</span>
		<span class="display--flex">
			<Button v-for="b in buttons()" :key="b.label" variant="transparent" class="pager__button" :aria-label="b.label" :title="b.label" :disabled="b.off || disabled" @click="emit('page', b.page)">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="b.path" /></svg>
			</Button>
		</span>
	</nav>
</template>

<style scoped>
.pager {
	padding-top: var(--space-3);
	color: var(--primary-font-color);
}
.pager__size {
	width: auto;
	min-width: 5.5em;
}
.pager__button {
	display: inline-flex;
	padding: 6px;
	border-radius: 50%;
	color: var(--primary-font-color);
}
.pager__button svg {
	width: 24px;
	height: 24px;
	fill: currentColor;
}
.pager__button:disabled {
	opacity: .35;
}
</style>
