<template>
  <div class="app-container">
    <h1>Signture 组件示例</h1>

    <section class="example-section">
      <h2>基础用法</h2>
      <div class="example-wrapper">
        <Signture v-model="img" />
      </div>
      <p class="tip">当前 v-model 值：{{ img || 'null' }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
const img = ref<string | null>(null)
</script>

<style scoped>
.app-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
  font-family: Arial, sans-serif;
}

.example-section {
  margin: 2rem 0;
  padding: 1.5rem;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
}

.example-wrapper {
  margin-top: 1rem;
}

.tip {
  color: #666;
  font-size: 12px;
}
</style>