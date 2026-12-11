<script setup lang="ts">
// A button in the site's looks: variant picks the color, or null none (a pill keeps its border); pill
// rounds its ends and slim makes it shorter. Given an href it is a link that looks like a button, and
// tag draws it as another element, such as the label of a file picker. Other attributes and classes
// go on the element as written.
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
