<script setup lang="ts">
// A table in the site's looks, rows between lines: the head slot fills the header row, the default
// slot the body. Attributes, such as the body's id, go on the table.
defineSlots<{head?(): unknown; default(): unknown}>();
defineProps<{bodyId?: string}>();
</script>

<template>
	<table class="linestable">
		<thead v-if="$slots.head"><tr class="headerrow"><slot name="head" /></tr></thead>
		<tbody :id="bodyId"><slot /></tbody>
	</table>
</template>
