<script setup>
import { ref } from 'vue'
import BouquetStage from './components/BouquetStage.vue'

const unavailable = ref(false)
</script>

<template>
  <main class="piece">
    <BouquetStage v-if="!unavailable" @unavailable="unavailable = true" />
    <p v-else class="notice" role="status">
      This bouquet grows in 3D, and needs a browser with WebGL turned on.
    </p>
    <p class="tagline">A little beauty, taking shape.</p>
  </main>
</template>

<style scoped>
.piece {
  position: relative;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.tagline,
.notice {
  margin: 0;
  font-family: 'EB Garamond', Garamond, 'Times New Roman', serif;
  font-style: italic;
  text-align: center;
}

.tagline {
  position: absolute;
  inset: auto 0 calc(clamp(1.5rem, 4.6vh, 3rem) + env(safe-area-inset-bottom));
  font-size: clamp(1.0625rem, 0.95rem + 0.4vw, 1.3125rem);
  letter-spacing: 0.012em;
  pointer-events: none;
  animation: appear 3.2s 1.4s cubic-bezier(0.4, 0, 0.3, 1) both;
}

.notice {
  position: absolute;
  inset: 50% auto auto 50%;
  width: min(22rem, 80vw);
  translate: -50% -50%;
  font-size: 1.375rem;
  line-height: 1.4;
  text-wrap: balance;
}

@media (max-height: 480px) {
  .tagline {
    bottom: 0.625rem;
    font-size: 0.9375rem;
  }
}

@keyframes appear {
  from {
    opacity: 0;
  }
}
</style>
