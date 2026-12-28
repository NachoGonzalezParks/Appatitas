<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  approveProvider,
  listProviders,
  setVerified,
  type AdminProvider,
  type ProviderStatus,
} from '../services/admin-provider.service'

// HU-020 — Aprobación de Proveedores y sello "Verificado" (RN-002, RN-021).
// Rechazar queda pendiente: la base no tiene un estado donde guardarlo (pedido a dev1).
const tab = ref<ProviderStatus>('pending_approval')
const providers = ref<AdminProvider[]>([])
const loading = ref(false)
const busyId = ref<string | null>(null)
const error = ref<string | null>(null)

async function load(status: ProviderStatus) {
  tab.value = status
  loading.value = true
  error.value = null
  const res = await listProviders(status)
  if (tab.value !== status) return // cambió de solapa mientras cargaba
  loading.value = false
  providers.value = res.data
  if (res.error) error.value = 'No se pudo cargar el listado.'
}

onMounted(() => load('pending_approval'))

async function run(id: string, action: () => Promise<{ error: Error | null }>) {
  busyId.value = id
  const { error: err } = await action()
  busyId.value = null
  await load(tab.value)
  if (err) error.value = `No se pudo completar la acción. ${err.message}`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-AR')
}
</script>

<template>
  <section class="page">
    <RouterLink class="back" :to="{ name: 'home' }">← Inicio</RouterLink>
    <h1>Proveedores</h1>
    <nav class="tabs">
      <button
        type="button"
        class="secondary"
        :aria-pressed="tab === 'pending_approval'"
        @click="load('pending_approval')"
      >
        Pendientes
      </button>
      <button type="button" class="secondary" :aria-pressed="tab === 'active'" @click="load('active')">
        Aprobados
      </button>
    </nav>

    <p v-if="error" class="err" role="alert">{{ error }}</p>
    <p v-if="loading" class="muted">Cargando…</p>
    <p v-else-if="providers.length === 0 && !error" class="muted">No hay proveedores en esta lista.</p>

    <div v-else class="form">
      <article v-for="p in providers" :key="p.id" class="card">
        <h2>{{ p.business_name }}</h2>
        <p>{{ p.categories.join(' · ') }}</p>
        <p class="muted">{{ p.description }}</p>
        <dl>
          <dt>CUIT/DNI</dt>
          <dd>{{ p.cuit_dni || '—' }}</dd>
          <dt>Zona</dt>
          <dd>{{ p.locations?.neighborhood || p.locations?.address || 'Punto en el mapa' }}</dd>
          <dt>Cobertura</dt>
          <dd>{{ p.radius_km }} km</dd>
          <dt>Alta</dt>
          <dd>{{ formatDate(p.created_at) }}</dd>
        </dl>
        <button
          v-if="p.status === 'pending_approval'"
          type="button"
          class="primary"
          :disabled="busyId !== null"
          @click="run(p.id, () => approveProvider(p.id))"
        >
          Aprobar
        </button>
        <button
          v-else
          type="button"
          class="secondary"
          :disabled="busyId !== null"
          @click="run(p.id, () => setVerified(p.id, !p.verified))"
        >
          {{ p.verified ? 'Quitar sello Verificado' : 'Otorgar sello Verificado' }}
        </button>
      </article>
    </div>
  </section>
</template>

<style scoped src="../../bc02-profiles/styles/provider.css"></style>
<style scoped>
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.tabs [aria-pressed='true'] {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
h2 {
  margin: 0;
  font-size: 1.1rem;
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
}
dt {
  color: var(--color-muted);
}
dd {
  margin: 0;
}
</style>
