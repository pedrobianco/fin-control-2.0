<script setup>
defineProps({ active: Boolean })
</script>

<template>
  <button class="chip" :class="{ active }"><slot /></button>
</template>

<style scoped>
.chip {
  flex: none; font-size: 12.5px; font-weight: 650; padding: 7px 13px; border-radius: 999px;
  cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--hairline);
  transition: background .15s var(--tick), color .15s var(--tick);
}
.chip.active { background: var(--brand); color: var(--brand-ink); border-color: transparent; }
</style>
