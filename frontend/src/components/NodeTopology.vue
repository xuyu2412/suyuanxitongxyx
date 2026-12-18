<template>
  <svg class="topo" viewBox="0 0 680 300" role="img" aria-label="联盟链网络拓扑">
    <defs>
      <linearGradient id="link" x1="0" x2="1">
        <stop offset="0%" stop-color="#3f6392" stop-opacity=".18"/>
        <stop offset="50%" stop-color="#3f6392" stop-opacity=".55"/>
        <stop offset="100%" stop-color="#3f6392" stop-opacity=".18"/>
      </linearGradient>
      <radialGradient id="hub">
        <stop offset="0%" stop-color="#b2605c" stop-opacity=".14"/>
        <stop offset="100%" stop-color="#b2605c" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <circle cx="340" cy="150" r="86" fill="url(#hub)"/>
    <line v-for="(p, i) in positions" :key="'l'+i" :x1="p.x" :y1="p.y" x2="340" y2="150"
      stroke="url(#link)" stroke-width="1.4" stroke-dasharray="5 6" class="link"/>
    <circle cx="340" cy="150" r="34" fill="#faf1f0" stroke="#b2605c" stroke-opacity=".7"/>
    <text x="340" y="146" text-anchor="middle" fill="#b2605c" font-size="12" font-family="monospace">EPoA</text>
    <text x="340" y="162" text-anchor="middle" fill="#8b98ab" font-size="9" font-family="monospace">3/4 背书</text>

    <g v-for="(node, i) in nodes" :key="node.nodeId || i">
      <circle :cx="positions[i].x" :cy="positions[i].y" r="27" fill="#ffffff" :stroke="node.accent || '#3f6392'" stroke-opacity=".75"/>
      <circle :cx="positions[i].x" :cy="positions[i].y" r="5" :fill="node.online ? (node.accent || '#3f6392') : '#b2605c'"/>
      <text :x="positions[i].x" :y="positions[i].y + 44" text-anchor="middle" fill="#2b3849" font-size="12">{{ node.nodeName || fallbackNames[i] }}</text>
      <text :x="positions[i].x" :y="positions[i].y + 60" text-anchor="middle" fill="#8b98ab" font-size="9.5" font-family="monospace">
        :{{ node.port || fallbackPorts[i] }} · H{{ node.height ?? 0 }}
      </text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue';
const props = defineProps({ nodes: { type: Array, default: () => [] } });
const fallbackNames = ['境外供应商', '国际物流承运', '自贸港保税仓', '口岸海关监管'];
const fallbackPorts = [7101, 7102, 7103, 7104];
const positions = [
  { x: 340, y: 42 }, { x: 588, y: 150 }, { x: 340, y: 258 }, { x: 92, y: 150 }
];
const nodes = computed(() => {
  const base = props.nodes.length ? props.nodes : fallbackNames.map((name, i) => ({ nodeName: name, port: fallbackPorts[i], online: false, height: 0 }));
  return base.slice(0, 4);
});
</script>

<style scoped>
.topo { width: 100%; height: auto; display: block; }
.link { animation: dash 3s linear infinite; }
@keyframes dash { to { stroke-dashoffset: -44; } }
</style>
