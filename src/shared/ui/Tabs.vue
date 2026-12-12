<script setup lang="ts">
// A tab strip in Bootstrap's markup, no script. v-model is the shown pane's id; panes stay with the caller,
// each shown with :class="{'show active': tab === id}".
defineProps<{tabs: {id: string; tip?: string; label?: string}[]}>();
const shown = defineModel<string>({required: true});
</script>

<template>
	<ul class="nav nav-tabs" role="tablist">
		<li
			v-for="tab in tabs" :key="tab.id"
			class="nav-item" role="presentation"
			v-bind="tab.tip ? {'data-toggle': 'tooltip', 'data-placement': 'top', title: tab.tip} : {}"
		>
			<a
				:href="`#${tab.id}`"
				class="nav-link" :class="{active: shown === tab.id}"
				role="tab" :aria-controls="tab.id" :aria-selected="shown === tab.id" :aria-label="tab.label"
				@click.prevent="shown = tab.id"
			><slot :name="tab.id" /></a>
		</li>
	</ul>
</template>

<style scoped>
/* the shown tab's icon, from the caller's slot */
.nav-link.active :deep(svg) {
	fill: var(--dark-fill-color);
}
.nav-link.active :deep(.stroke--primary) {
	stroke: var(--dark-fill-color);
}
</style>
