<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { authStore } from '@/stores/auth.store'
import {
  getLostReports,
  type LostReportWithLocation,
} from '@/bc04-community/services/lost-report.service'
import ReportCard from '@/bc04-community/components/ReportCard.vue'

// HU-013 — Mapa comunitario de alertas (público, sin sesión). En esta entrega es
// una LISTA filtrable de reportes activos; la vista de mapa con pines por radio se
// suma cuando dev1 provea la RPC geoespacial (locations solo guarda geography).
const loading = ref(true)
const reports = ref<LostReportWithLocation[]>([])

const filters = reactive({
  species: '',
  since: '',
})

async function load() {
  loading.value = true
  const { data } = await getLostReports({
    species: filters.species || undefined,
    since: filters.since || undefined,
  })
  reports.value = data
  loading.value = false
}

onMounted(load)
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
    </div>

    <p class="note">🗺️ La vista de mapa con pines llega en la próxima entrega.</p>

    <p v-if="loading" class="muted">Cargando reportes…</p>
    <p v-else-if="reports.length === 0" class="empty">No hay reportes activos con esos filtros.</p>
    <div v-else class="list">
      <ReportCard
        v-for="r in reports"
        :key="r.id"
        :report="r"
        @closed="reports = reports.filter((x) => x.id !== $event)"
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
.note {
  margin: 6px 0 16px;
  padding: 10px 12px;
  background: var(--color-bg, #f8fafc);
  border: 1px dashed var(--color-border);
  border-radius: 8px;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.empty {
  color: var(--color-muted);
  padding: 20px 0;
}
.list {
  display: grid;
  gap: 10px;
}
</style>
