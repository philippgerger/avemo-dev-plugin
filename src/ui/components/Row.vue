<script setup lang="ts">
// Generic label + control row. Omits the label element entirely when no label
// is given (e.g. a full-width button row). `stacked` puts the control below the
// label for wide controls (segmented toggles, sliders).
defineProps<{
  label?: string
  stacked?: boolean
}>()
</script>

<template>
  <div class="avemo-row" :class="{ 'is-stacked': stacked }">
    <span v-if="label" class="avemo-row__label">{{ label }}</span>
    <div class="avemo-row__control">
      <slot />
    </div>
  </div>
</template>
