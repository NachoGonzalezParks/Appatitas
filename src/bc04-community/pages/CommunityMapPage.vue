<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { authStore } from '@/stores/auth.store'
import {
  getLostReports,
  getLostReportsNear,
  type LostReportWithLocation,
  type NearbyReport,
} from '@/bc04-community/services/lost-report.service'
import ReportCard from '@/bc04-community/components/ReportCard.vue'
import CommunityMap from '@/bc04-community/components/CommunityMap.vue'

// HU-013 — Mapa comunitario de alertas (público, sin sesión).
// El mapa con pines usa la RPC `lost_reports_near` (trae lat/lng + distancia) y
// necesita la ubicación del visitante. Si no la da, queda el listado filtrable.
const RADIOS = [5000, 10000, 20000]

const loading = ref(true)
const reports = ref<LostReportWithLocation[]>([])

const center = ref<{ lat: number; lng: number } | null>(null)
const nearby = ref<NearbyReport[]>([])
const radiusM = ref(5000)
const geoBusy = ref(false)
const geoError = ref<string | null>(null)

const filters = reactive({ species: '', since: '' })

async function load() {
  loading.value = true
  const { data } = await getLostReports({
    species: filters.species || undefined,
    since: filters.since || undefined,
  })
  reports.value = data
  loading.value = false
  if (center.value) loadNearby()
}

async function loadNearby() {
  if (!center.value) return
  const { data } = await getLostReportsNear(center.value.lat, center.value.lng, radiusM.value, {
    species: filters.species || undefined,
    since: filters.since || undefined,
  })
  nearby.value = data
}

function locate() {
  geoError.value = null
  if (!navigator.geolocation) {
    geoError.value = 'Tu navegador no permite geolocalización.'
    return
  }
  geoBusy.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      geoBusy.value = false
      center.value = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      loadNearby()
    },
    () => {
      geoBusy.value = false
      geoError.value = 'No pudimos obtener tu ubicación. Igual podés ver el listado.'
    },
    { enableHighAccuracy: true, timeout: 10_000 },
  )
}

onMounted(() => {
  load()
  locate()
})
</script>

<template>
  <section class="map-page">
    <header class="head">
      <h1>Mapa comunitario</h1>
      <p class="muted">Reportes de mascotas perdidas cerca tuyo.</p>
    </header>

    <div class="cta">
      <RouterLink v-if="authStore.user" class="btn primary" :to="{ name: 'lost-report-new' }">
        + Reportar perdida
      </RouterLink>
      <RouterLink class="btn" :to="{ name: 'found-pet' }">🐕 Reportar encontrada</RouterLink>
    </div>

    <div class="filters">
      <label>
        Especie
        <select v-model="filters.species" @change="load">
          <option value="">Todas</option>
          <option value="perro">Perro</option>
          <option value="gato">Gato</option>
          <option value="otro">Otro</option>
        </select>
      </label>
      <label>
        Desde
        <input v-model="filters.since" type="date" @change="load" />
      </label>
      <label v-if="center">
        Radio
        <select v-model.number="radiusM" @change="loadNearby">
          <option v-for="r in RADIOS" :key="r" :value="r">{{ r / 1000 }} km</option>
        </select>
      </label>
    </div>

    <template v-if="center">
      <CommunityMap :center="center" :reports="nearby" :radius-m="radiusM" />
      <p class="near-count">
        {{ nearby.length }} reporte{{ nearby.length === 1 ? '' : 's' }} en {{ radiusM / 1000 }} km.
      </p>
    </template>

    <div v-else class="note">
      <p>🗺️ Activá tu ubicación para ver el mapa con los reportes cercanos.</p>
      <button type="button" class="btn" :disabled="geoBusy" @click="locate">
        📍 {{ geoBusy ? 'Buscando…' : 'Usar mi ubicación' }}
      </button>
      <p v-if="geoError" class="err">{{ geoError }}</p>
    </div>

    <h2 class="list-title">Todos los reportes activos</h2>
    <p v-if="loading" class="muted">Cargando reportes…</p>
    <p v-else-if="reports.length === 0" class="empty">No hay reportes activos con esos filtros.</p>
    <div v-else class="list">
      <ReportCard
        v-for="r in reports"
        :key="r.id"
        :report="r"
        @closed="reports = reports.filter((x) => x.id !== $event); loadNearby()"
      />
    </div>
  </section>
</template>

<style scoped>
.map-page {
  max-width: 560px;
  margin: 0 auto;
}
.head h1 {
  margin-bottom: 2px;
}
.muted {
  color: var(--color-muted);
}
.cta {
  display: flex;
  gap: 10px;
  margin: 14px 0;
  flex-wrap: wrap;
}
.btn {
  padding: 9px 14px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  text-decoration: none;
  color: var(--color-text);
  font-weight: 600;
  background: var(--color-bg);
  cursor: pointer;
}
.btn.primary {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
}
.filters {
  display: flex;
  gap: 12px;
  margin: 12px 0;
  flex-wrap: wrap;
}
.filters label {
  display: grid;
  gap: 4px;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.filters select,
.filters input {
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
}
.near-count {
  margin: 8px 0 0;
  color: var(--color-muted);
  font-size: 0.85rem;
}
.note {
  margin: 6px 0 16px;
  padding: 12px;
  background: var(--color-bg, #f8fafc);
  border: 1px dashed var(--color-border);
  border-radius: 10px;
  display: grid;
  gap: 8px;
  justify-items: start;
  font-size: 0.9rem;
  color: var(--color-muted);
}
.note p {
  margin: 0;
}
.list-title {
  font-size: 1rem;
  margin: 20px 0 10px;
}
.empty {
  color: var(--color-muted);
  padding: 20px 0;
}
.list {
  display: grid;
  gap: 10px;
}
.err {
  color: #dc2626;
}
</style>
