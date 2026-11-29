<script setup lang="ts">
withDefaults(defineProps<{ label: string; note?: string }>(), { note: '' })
</script>

<template>
  <div class="binder-divider">
    <span class="binder-tab">
      <span class="inline-block h-1.5 w-1.5 rounded-full bg-[#6E5641]"></span>
      {{ label }}
    </span>
    <span v-if="note" class="text-xs font-semibold text-[#6E6257]">{{ note }}</span>
  </div>
</template>
