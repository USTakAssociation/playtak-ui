<script setup lang="ts">
// A page over the board, below the header: the board, the side panels and any game stay underneath.
</script>

<template>
	<div class="page-layer">
		<slot />
	</div>
</template>

<style scoped>
/* below the header (36px and its border), above the side panels; it scrolls, not the window */
.page-layer {
	position: fixed;
	inset: 37px 0 0;
	z-index: 20;
	overflow: auto;
	background-color: var(--primary-bg-color);
}
</style>
