<script setup>
defineProps({
  variant: { type: String, default: 'primary' }, // primary | line | ghost
  type: { type: String, default: 'button' },
  disabled: Boolean,
  block: Boolean,
})
</script>

<template>
  <button :type="type" :disabled="disabled" class="btn" :class="[variant, { block }]">
    <slot />
  </button>
</template>

<style scoped>
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  height: 50px; padding: 0 20px; border-radius: var(--r-md); border: 1px solid transparent;
  font-size: 15px; font-weight: 700; cursor: pointer;
  transition: transform .12s var(--tick), background .15s var(--tick), opacity .15s var(--tick);
}
.btn.block { width: 100%; }
.btn:active { transform: scale(.98); }
.btn:disabled { opacity: .5; cursor: not-allowed; }
.primary { background: var(--brand); color: var(--brand-ink); box-shadow: var(--shadow-md); }
.line { height: 44px; background: transparent; color: var(--brand); border-color: var(--hairline); }
.ghost { height: 44px; background: var(--surface-2); color: var(--text); }
</style>
