<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">{{ eyebrow }}</div>
      <h1 class="page-title">{{ title }}</h1>
      <p class="page-desc">{{ desc }}</p>
    </div>
    <div class="head-actions"><slot name="actions" /></div>
  </div>
</template>
<script setup>
defineProps({ eyebrow: { type: String, default: 'QIONGGANG CHAIN' }, title: String, desc: String });
</script>
