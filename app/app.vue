<script setup lang="ts">
const { hydrate } = useRekapinStore()
const { initTheme } = useTheme()

onMounted(() => {
  initTheme()
  hydrate()
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
