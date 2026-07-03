<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue'
import { ChevronDown, Check } from 'lucide-vue-next'

interface Option {
  value: string
  label: string
}

const props = defineProps<{
  modelValue: string
  options: Option[]
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const rootEl = ref<HTMLElement | null>(null)
const open = ref(false)

const selectedLabel = computed(
  () => props.options.find((o) => o.value === props.modelValue)?.label ?? '',
)

// Close when a pointerdown lands outside our root. composedPath() sees through
// the shadow DOM, so this works even though we live inside a shadow root.
function onOutside(e: PointerEvent) {
  if (rootEl.value && !e.composedPath().includes(rootEl.value)) close()
}

function openMenu() {
  open.value = true
  window.addEventListener('pointerdown', onOutside, true)
}

function close() {
  if (!open.value) return
  open.value = false
  window.removeEventListener('pointerdown', onOutside, true)
}

function toggle() {
  if (open.value) close()
  else openMenu()
}

function select(value: string) {
  emit('update:modelValue', value)
  close()
}

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onOutside, true)
})
</script>

<template>
  <div ref="rootEl" class="avemo-select">
    <button type="button" class="avemo-select__trigger" @click="toggle">
      <span class="avemo-select__value">{{ selectedLabel }}</span>
      <ChevronDown class="avemo-select__chevron" :size="14" />
    </button>
    <div v-if="open" class="avemo-select__menu">
      <button
        v-for="opt in options"
        :key="opt.value"
        type="button"
        class="avemo-select__option"
        :class="{ 'is-active': opt.value === modelValue }"
        @click="select(opt.value)"
      >
        <Check v-if="opt.value === modelValue" :size="14" />
        <span>{{ opt.label }}</span>
      </button>
    </div>
  </div>
</template>
