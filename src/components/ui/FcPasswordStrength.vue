<script setup>
import { computed } from 'vue'

const props = defineProps({ password: { type: String, default: '' } })

const info = computed(() => {
  const pw = props.password || ''
  if (!pw) return { level: 0, label: '', color: '', tip: '' }

  let variety = 0
  if (/[a-z]/.test(pw)) variety++
  if (/[A-Z]/.test(pw)) variety++
  if (/\d/.test(pw)) variety++
  if (/[^A-Za-z0-9]/.test(pw)) variety++

  let level
  if (pw.length < 6) level = 1
  else if (pw.length < 8 || variety <= 1) level = 2
  else if (pw.length >= 12 && variety >= 3) level = 4
  else if (variety >= 3) level = 4
  else level = 3

  const meta = {
    1: { label: 'Muito fraca', color: 'var(--expense)' },
    2: { label: 'Fraca', color: 'var(--warning)' },
    3: { label: 'Média', color: 'var(--info)' },
    4: { label: 'Forte', color: 'var(--income)' },
  }[level]

  const tips = []
  if (pw.length < 8) tips.push('use 8+ caracteres')
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) tips.push('misture maiúsculas e minúsculas')
  if (!/\d/.test(pw)) tips.push('inclua números')
  if (!/[^A-Za-z0-9]/.test(pw)) tips.push('inclua um símbolo')

  return { level, ...meta, tip: tips.slice(0, 2).join(' · ') }
})
</script>

<template>
  <div v-if="info.level" class="strength">
    <div class="bars">
      <span v-for="n in 4" :key="n" class="seg"
            :style="{ background: n <= info.level ? info.color : 'var(--surface-3)' }" />
    </div>
    <div class="meta">
      <span class="label" :style="{ color: info.color }">{{ info.label }}</span>
      <span v-if="info.tip" class="tip muted">{{ info.tip }}</span>
    </div>
  </div>
</template>

<style scoped>
.strength { margin-top: 8px; }
.bars { display: flex; gap: 5px; }
.seg { flex: 1; height: 5px; border-radius: 999px; transition: background .2s var(--tick); }
.meta { display: flex; justify-content: space-between; gap: 10px; margin-top: 6px; }
.label { font-size: 12px; font-weight: 700; }
.tip { font-size: 11.5px; text-align: right; }
</style>
