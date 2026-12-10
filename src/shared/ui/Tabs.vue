<script setup lang="ts">
// A strip of tabs, the Bootstrap markup and looks without its script. v-model is the id of the
// pane shown; each tab's contents come from the slot named after it. The panes stay with their
// callers, as the settings drawer's sit apart from its strip: each is shown with
// :class="{'show active': tab === id}".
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
