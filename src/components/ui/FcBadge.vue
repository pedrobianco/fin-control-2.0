<script setup>
defineProps({ tone: { type: String, default: 'info' } }) // info | income | expense | warning | overdue
</script>

<template>
  <span class="badge" :class="tone"><slot /></span>
</template>

<style scoped>
.badge {
  display: inline-flex; align-items: center; font-size: 10.5px; font-weight: 700;
  padding: 2.5px 8px; border-radius: 999px; letter-spacing: .02em; white-space: nowrap;
}
.info { background: var(--info-soft); color: var(--info); }
.income { background: var(--income-soft); color: var(--income); }
.expense { background: var(--expense-soft); color: var(--expense); }
.warning { background: var(--warning-soft); color: var(--warning); }
.overdue { background: var(--overdue-soft); color: var(--overdue); }
</style>
