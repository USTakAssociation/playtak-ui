<script setup lang="ts">
// A site table: the head slot is the header row, the default slot the body.
defineSlots<{head?(): unknown; default(): unknown}>();
defineProps<{bodyId?: string}>();
</script>

<template>
	<table class="data-table">
		<thead v-if="$slots.head"><tr class="data-table__head-row"><slot name="head" /></tr></thead>
		<tbody :id="bodyId"><slot /></tbody>
	</table>
</template>
