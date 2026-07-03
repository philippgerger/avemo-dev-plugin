<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

// Local buffer so partial typing (e.g. "#ab") doesn't overwrite the model
// mid-edit. Kept in sync whenever the model changes from the outside.
const hexText = ref(props.modelValue)
watch(
  () => props.modelValue,
  (v) => {
    hexText.value = v
  },
)

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

function onSwatch(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}

function onHexInput(e: Event) {
  const raw = (e.target as HTMLInputElement).value
  hexText.value = raw
  const v = raw.startsWith('#') ? raw : `#${raw}`
  if (HEX_RE.test(v)) emit('update:modelValue', v)
}
</script>

<template>
  <div class="avemo-color">
    <span class="avemo-color__swatch" :style="{ background: modelValue }">
      <input type="color" :value="modelValue" @input="onSwatch" />
    </span>
    <input
      class="avemo-color__hex"
      type="text"
      spellcheck="false"
      :value="hexText"
      @input="onHexInput"
    />
  </div>
</template>
