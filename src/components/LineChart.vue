<script setup>
// Lijngrafiek met een tijdas die evenredig is met de datums. Tekent opnieuw zodra de gegevens veranderen.
import { ref, watch, onBeforeUnmount, nextTick, onMounted } from 'vue'
import { Chart, LineController, LineElement, PointElement, LinearScale, Tooltip, Filler } from 'chart.js'
import { dayNumber } from '../body.js'

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip, Filler)

// series: [{ label, color, points: [{date, value}], width?, dots?, fill? }]
const props = defineProps({
  series: { type: Array, required: true },
  unit: { type: String, default: '' },
  decimals: { type: Number, default: 1 },
  label: { type: String, default: '' },
})

const canvas = ref(null)
let chart = null

const dayToDate = (n) => new Date(n * 86400000).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayToFull = (n) => new Date(n * 86400000).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

async function draw() {
  await nextTick()
  chart?.destroy()
  chart = null
  if (!canvas.value || !props.series.some((s) => s.points.length)) return
  const nums = props.series.flatMap((s) => s.points.map((p) => dayNumber(p.date)))
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const pad = Math.max(1, Math.round((max - min) * 0.04))
  chart = new Chart(canvas.value, {
    type: 'line',
    data: {
      datasets: props.series.map((s) => ({
        label: s.label,
        data: s.points.map((p) => ({ x: dayNumber(p.date), y: p.value })),
        borderColor: s.color,
        backgroundColor: s.color + '22',
        pointBackgroundColor: s.color,
        pointRadius: s.dots === false ? 0 : 3.5,
        pointHoverRadius: 5,
        borderWidth: s.width ?? 2,
        tension: 0.2,
        fill: !!s.fill,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'nearest', intersect: false, axis: 'x' },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => dayToFull(items[0].parsed.x),
            label: (c) => `${c.dataset.label}: ${c.parsed.y.toLocaleString('nl-BE', { maximumFractionDigits: props.decimals })} ${props.unit}`,
          },
        },
      },
      scales: {
        x: {
          type: 'linear',
          min: min - pad,
          max: max + pad,
          ticks: { color: '#a1a1aa', maxTicksLimit: 5, maxRotation: 0, callback: (v) => dayToDate(v) },
          grid: { display: false },
        },
        y: {
          ticks: { color: '#a1a1aa' },
          grid: { color: '#27272a' },
          title: { display: !!props.unit, text: props.unit, color: '#a1a1aa' },
        },
      },
    },
  })
}

onMounted(draw)
watch(() => props.series, draw, { deep: true })
onBeforeUnmount(() => chart?.destroy())
</script>

<template>
  <div class="h-64 rounded-xl border border-zinc-800 bg-zinc-900 p-3">
    <canvas ref="canvas" role="img" :aria-label="label" data-testid="body-chart"></canvas>
  </div>
</template>
