<!-- Draws a ```mermaid block in the browser, as GitHub does. -->
<script setup>
import { onMounted, ref, useId, watch } from 'vue'
import { useData } from 'vitepress'

const props = defineProps({ code: { type: String, required: true } })
const { isDark } = useData()
const id = `mermaid-${useId()}`
const source = decodeURIComponent(props.code)
const svg = ref('')
const error = ref('')

const draw = async () => {
  try {
    const { default: mermaid } = await import('mermaid')
    mermaid.initialize({
      startOnLoad: false,
      theme: isDark.value ? 'dark' : 'default'
    })
    svg.value = (await mermaid.render(id, source)).svg
    error.value = ''
  } catch (e) {
    error.value = String(e)
  }
}

onMounted(draw)
watch(isDark, draw)
</script>

<template>
  <pre v-if="error" class="mermaid-error"
    >{{ error }}

{{ source }}</pre
  >
  <div v-else class="mermaid-diagram" v-html="svg" />
</template>

<style scoped>
.mermaid-diagram {
  margin: 16px 0;
  overflow-x: auto;
}
.mermaid-error {
  overflow-x: auto;
}
</style>
