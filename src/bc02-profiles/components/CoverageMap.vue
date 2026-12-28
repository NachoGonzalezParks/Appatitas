<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// HU-005 — Pin de ubicación con el radio de cobertura. Tocar el mapa mueve el pin.
const props = defineProps<{ point: { lat: number; lng: number }; radiusKm: number }>()
const emit = defineEmits<{ move: [point: { lat: number; lng: number }] }>()

const el = ref<HTMLElement | null>(null)
let map: L.Map | null = null
let pin: L.CircleMarker | null = null
let area: L.Circle | null = null

function draw() {
  if (!map) return
  const at: L.LatLngTuple = [props.point.lat, props.point.lng]
  pin?.remove()
  area?.remove()
  area = L.circle(at, {
    radius: Math.max(props.radiusKm || 0, 0) * 1000,
    color: '#2563eb',
    weight: 1,
    fillOpacity: 0.08,
    interactive: false,
  }).addTo(map)
  pin = L.circleMarker(at, {
    radius: 8,
    color: '#fff',
    weight: 2,
    fillColor: '#dc2626',
    fillOpacity: 1,
    interactive: false,
  }).addTo(map)
  if (props.radiusKm > 0) map.fitBounds(area.getBounds(), { animate: false })
  else map.setView(at, 13)
}

onMounted(() => {
  if (!el.value) return
  map = L.map(el.value, { scrollWheelZoom: false })
  map.setView([props.point.lat, props.point.lng], 13)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  }).addTo(map)
  map.on('click', (e: L.LeafletMouseEvent) => emit('move', { lat: e.latlng.lat, lng: e.latlng.lng }))
  draw()
})

onBeforeUnmount(() => {
  map?.remove()
  map = null
})

watch(() => [props.point.lat, props.point.lng, props.radiusKm], draw)
</script>

<template>
  <div ref="el" class="map" role="application" aria-label="Ubicación y radio de cobertura"></div>
</template>

<style scoped>
.map {
  height: 260px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  z-index: 0;
}
</style>
