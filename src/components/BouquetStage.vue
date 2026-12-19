<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Experience } from '../experience/Experience.js'

const emit = defineEmits(['unavailable'])
const canvas = ref(null)
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
let experience = null

function start() {
  experience?.dispose()
  experience = null
  try {
    experience = new Experience(canvas.value, { reducedMotion: motion.matches })
    experience.play()
    if (import.meta.env.DEV) window.__bouquet = experience
  } catch (error) {
    console.warn('The bouquet could not be rendered.', error)
    emit('unavailable')
  }
}

onMounted(() => {
  start()
  motion.addEventListener('change', start)
})

onBeforeUnmount(() => {
  motion.removeEventListener('change', start)
  experience?.dispose()
  experience = null
})
</script>

<template>
  <div class="stage">
    <canvas
      ref="canvas"
      role="img"
      aria-label="A hand-tied bouquet of roses, peonies and tulips, assembling itself. Press R to replay."
    />
  </div>
</template>

<style scoped>
.stage {
  position: absolute;
  inset: 0;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
</style>
