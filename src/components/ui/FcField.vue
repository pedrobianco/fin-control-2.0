<script setup>
defineProps({ label: String, id: String })
</script>

<template>
  <label class="field" :for="id">
    <span v-if="label" class="lbl">{{ label }}</span>
    <slot />
  </label>
</template>

<style scoped>
.field { display: block; }
.lbl { display: block; font-size: 12px; font-weight: 650; color: var(--text-2); margin-bottom: 6px; }
.field :deep(input),
.field :deep(select) {
  width: 100%; height: 44px; border-radius: var(--r-md); border: 1px solid var(--hairline);
  background: var(--surface-2); color: var(--text); padding: 0 14px; font: inherit; font-size: 14px;
}
.field :deep(input:focus),
.field :deep(select:focus) { outline: 2px solid var(--brand); outline-offset: 1px; }
</style>
