<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { NearbyReport } from '@/bc04-community/services/lost-report.service'

// HU-013 — Mapa con pines de reportes cercanos (Leaflet + OpenStreetMap).
// Las coordenadas llegan de la RPC `lost_reports_near` (dev1): `locations`
// guarda geography y no se puede leer lat/lng desde el cliente.
const props = defineProps<{
  center: { lat: number; lng: number }
  reports: NearbyReport[]
  radiusM: number
}>()

const el = ref<HTMLElement | null>(null)
let map: L.Map | null = null
let layer: L.LayerGroup | null = null
let ring: L.Circle | null = null

// Leaflet resuelve los iconos por URL relativa al CSS y con el bundler quedan
// rotos: usamos un marcador propio en DivIcon, sin assets.
function pin(color: string) {
  return L.divIcon({
    className: 'pin',
    html: `<span style="background:${color}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
}

function waUrl(phone: string): string {
  let d = (phone || '').replace(/\D/g, '')
  if (!d) return ''
  if (!d.startsWith('54')) d = `54${d}`
  return `https://wa.me/${d}`
}

function formatDate(v: string): string {
  const [y, m, d] = v.split('-')
  return `${d}/${m}/${y}`
}

function draw() {
  if (!map) return
  layer?.clearLayers()
  ring?.remove()

  ring = L.circle([props.center.lat, props.center.lng], {
    radius: props.radiusM,
    color: '#6366f1',
    weight: 1,
    fillOpacity: 0.05,
  }).addTo(map)

  L.marker([props.center.lat, props.center.lng], { icon: pin('#6366f1') })
    .bindPopup('Estás acá')
    .addTo(layer as L.LayerGroup)

  for (const r of props.reports) {
    const wa = waUrl(r.contact_phone)
    const html = `
      <strong>${r.name}</strong><br>
      ${r.species}${r.breed ? ` · ${r.breed}` : ''}<br>
      Visto: ${formatDate(r.incident_date)}<br>
      ${Math.round(r.distance_m)} m
      ${wa ? `<br><a href="${wa}" target="_blank" rel="noopener noreferrer">💬 Tengo información</a>` : ''}`
    L.marker([r.lat, r.lng], { icon: pin('#dc2626') })
      .bindPopup(html)
      .addTo(layer as L.LayerGroup)
  }

  map.setView([props.center.lat, props.center.lng], props.radiusM > 10000 ? 11 : 13)
}

onMounted(() => {
  if (!el.value) return
  map = L.map(el.value, { scrollWheelZoom: false })
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  }).addTo(map)
  layer = L.layerGroup().addTo(map)
  draw()
})

onBeforeUnmount(() => {
  map?.remove()
  map = null
})

watch(() => [props.reports, props.center, props.radiusM], draw, { deep: true })
</script>

<template>
  <div ref="el" class="map" role="application" aria-label="Mapa de reportes cercanos"></div>
</template>

<style>
/* sin scope: Leaflet inyecta el marcador fuera del árbol del componente */
.pin span {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 1px 4px rgb(0 0 0 / 0.4);
}
</style>

<style scoped>
.map {
  height: 320px;
  width: 100%;
  border-radius: 12px;
  border: 1px solid var(--color-border);
  z-index: 0;
}
</style>
