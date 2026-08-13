<template>
  <section class="card"><slot /></section>
</template>

<style scoped>
.card {
  background: var(--surface); border: 1px solid var(--hairline);
  border-radius: var(--r-lg); box-shadow: var(--shadow-sm); padding: var(--space-4);
}
</style>
