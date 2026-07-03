<script setup lang="ts">
const props = defineProps<{
  modelValue: number
  min: number
  max: number
  step: number
  format?: (n: number) => string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

function onInput(e: Event) {
  emit('update:modelValue', Number((e.target as HTMLInputElement).value))
}

function display(n: number): string {
  return props.format ? props.format(n) : String(n)
}
</script>

<template>
  <div class="avemo-range">
    <input
      type="range"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue"
      @input="onInput"
    />
    <span class="avemo-range__value">{{ display(modelValue) }}</span>
  </div>
</template>
