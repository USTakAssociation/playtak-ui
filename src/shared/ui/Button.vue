<script setup lang="ts">
// A site button: variant sets the color (null for none), pill rounds it, slim shortens it. With href it's a
// link; tag renders another element (e.g. a file picker's label).
const {variant = 'secondary', pill = false, slim = false, href, tag} = defineProps<{
	variant?: 'primary' | 'secondary' | 'transparent' | 'link' | null;
	pill?: boolean;
	slim?: boolean;
	href?: string;
	tag?: string;
}>();
</script>

<template>
	<component :is="tag ?? (href ? 'a' : 'button')" :href class="btn" :class="[variant && `btn-${variant}`, {'btn-pill': pill, 'btn-slim': slim}]"><slot /></component>
</template>
