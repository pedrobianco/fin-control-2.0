<script setup>
defineProps({ size: { type: [Number, String], default: 32 } })
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="brand-mark">
    <defs>
      <linearGradient id="fcbg" x1="64" y1="40" x2="448" y2="472" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#7E52FF" />
        <stop offset="1" stop-color="#571BD6" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="116" fill="url(#fcbg)" />
    <circle cx="256" cy="264" r="196" fill="#ffffff" />
    <path d="M148 366 L222 300 L286 352 L356 286 L418 222" fill="none" stroke="#4318AE" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M352 188 H432 V268" fill="none" stroke="#B98BFF" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>

<style scoped>
.brand-mark { display: block; flex: none; }
</style>
