<script setup lang="ts">
// Numeric input with an optional unit suffix. Values are clamped to [min, max]
// on every input so the store never receives an out-of-range number.
const props = withDefaults(
  defineProps<{
    modelValue: number
    min?: number
    max?: number
    step?: number
    unit?: string
  }>(),
  { step: 1 },
)
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

function clamp(n: number): number {
  let v = n
  if (props.min !== undefined) v = Math.max(props.min, v)
  if (props.max !== undefined) v = Math.min(props.max, v)
  return v
}

function onInput(e: Event) {
  const raw = (e.target as HTMLInputElement).value
  // Allow the field to be momentarily empty while the user retypes a value.
  if (raw === '') return
  const n = Number(raw)
  if (Number.isNaN(n)) return
  emit('update:modelValue', clamp(n))
}
</script>

<template>
  <div class="avemo-num">
    <input
      type="number"
      :value="modelValue"
      :min="min"
      :max="max"
      :step="step"
      @input="onInput"
    />
    <span v-if="unit" class="avemo-num__unit">{{ unit }}</span>
  </div>
</template>
