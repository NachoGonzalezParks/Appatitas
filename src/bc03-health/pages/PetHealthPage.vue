<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { getPet, type Pet } from '@/bc02-profiles/services/pet.service'
import {
  getHealthRecords,
  deleteHealthRecord,
  type HealthRecord,
} from '@/bc03-health/services/health.service'
import PassportShareCard from '@/bc03-health/components/PassportShareCard.vue'

// HU-007 — Historial de salud de la mascota (ver / editar / eliminar registros).
const route = useRoute()
const petId = computed(() => route.params.petId as string)

const pet = ref<Pet | null>(null)
const records = ref<HealthRecord[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const confirmingId = ref<string | null>(null)
const deletingId = ref<string | null>(null)

const TYPE_LABEL: Record<string, string> = {
  vaccination: 'Vacuna',
  deworming: 'Desparasitación',
  clinical_visit: 'Visita clínica',
}

// Ruta de edición según el tipo de registro.
const EDIT_ROUTE: Record<string, string> = {
  vaccination: 'vaccination-edit',
  deworming: 'deworming-edit',
  clinical_visit: 'clinical-edit',
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const [y, m, d] = value.split('-')
  return `${d}/${m}/${y}`
}

// RN-022 — alerta visual cuando el vencimiento está a menos de 30 días (o vencido).
function alertFor(r: HealthRecord): string | null {
  if (!r.next_due_date) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(`${r.next_due_date}T00:00:00`)
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000)
  if (days <= 0) return '⚠️ VENCIDA'
  if (days < 30) return `⚠️ Vence en ${days} día${days === 1 ? '' : 's'}`
  return null
}

// Texto principal según el tipo de registro.
function titleOf(r: HealthRecord): string {
  if (r.type === 'vaccination') return r.vaccine_type || 'Vacuna'
  if (r.type === 'deworming') return r.deworming_type ? `Desparasitación (${r.deworming_type})` : 'Desparasitación'
  return r.visit_reason || 'Visita clínica'
}

async function load() {
  loading.value = true
  error.value = null
  const [petRes, recRes] = await Promise.all([getPet(petId.value), getHealthRecords(petId.value)])
  if (petRes.error || recRes.error) {
    error.value = 'No pudimos cargar el historial de salud.'
  } else {
    pet.value = petRes.data
    records.value = recRes.data
  }
  loading.value = false
}

async function onDelete(id: string) {
  deletingId.value = id
  const { error: err } = await deleteHealthRecord(id)
  deletingId.value = null
  confirmingId.value = null
  if (err) {
    error.value = 'No se pudo eliminar el registro. Intentá de nuevo.'
    return
  }
  records.value = records.value.filter((r) => r.id !== id)
}

onMounted(load)
</script>

<template>
  <section class="health">
    <RouterLink class="back" :to="{ name: 'pets' }">← Mis mascotas</RouterLink>

    <header class="head">
      <h1>Salud{{ pet ? ` de ${pet.name}` : '' }}</h1>
    </header>

    <nav class="add-row">
      <RouterLink class="add" :to="{ name: 'vaccination-new', params: { petId } }">+ Vacuna</RouterLink>
      <RouterLink class="add" :to="{ name: 'deworming-new', params: { petId } }">+ Desparasitación</RouterLink>
      <RouterLink class="add" :to="{ name: 'clinical-new', params: { petId } }">+ Consulta</RouterLink>
    </nav>

    <PassportShareCard :pet-id="petId" />

    <p v-if="loading" class="muted">Cargando…</p>
    <p v-else-if="error" class="err" role="alert">{{ error }}</p>

    <template v-else>
      <p v-if="records.length === 0" class="empty">
        Todavía no hay registros de salud.
        <RouterLink :to="{ name: 'vaccination-new', params: { petId } }">Cargá la primera vacuna</RouterLink>.
      </p>

      <ul v-else class="list">
        <li v-for="r in records" :key="r.id" class="item">
          <div class="item-main">
            <span class="badge">{{ TYPE_LABEL[r.type] ?? r.type }}</span>
            <strong class="title">{{ titleOf(r) }}</strong>
            <p class="meta">
              Aplicada: {{ formatDate(r.applied_date) }}
              <span v-if="r.next_due_date"> · Próxima: {{ formatDate(r.next_due_date) }}</span>
              <span v-if="r.vet_name"> · {{ r.vet_name }}</span>
            </p>
            <p v-if="alertFor(r)" class="alert">{{ alertFor(r) }}</p>
          </div>

          <div v-if="confirmingId === r.id" class="confirm">
            <span>¿Eliminar?</span>
            <button type="button" class="link danger" :disabled="deletingId === r.id" @click="onDelete(r.id)">
              {{ deletingId === r.id ? 'Eliminando…' : 'Sí' }}
            </button>
            <button type="button" class="link" @click="confirmingId = null">No</button>
          </div>
          <div v-else class="item-actions">
            <RouterLink class="link" :to="{ name: EDIT_ROUTE[r.type], params: { petId, recordId: r.id } }">
              Editar
            </RouterLink>
            <button type="button" class="link danger" @click="confirmingId = r.id">Eliminar</button>
          </div>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.health {
  max-width: 520px;
  margin: 0 auto;
}
.back {
  display: inline-block;
  margin-bottom: 12px;
  color: var(--color-muted);
  text-decoration: none;
  font-size: 0.9rem;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.head h1 {
  margin: 0;
}
.add-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0 4px;
}
.add {
  padding: 8px 12px;
  border: 1px solid var(--color-primary);
  border-radius: 8px;
  color: var(--color-primary);
  text-decoration: none;
  font-weight: 600;
  white-space: nowrap;
  font-size: 0.9rem;
}
.alert {
  margin: 4px 0 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: #b45309;
}
.muted,
.empty {
  color: var(--color-muted);
}
.list {
  list-style: none;
  padding: 0;
  margin: 16px 0 0;
  display: grid;
  gap: 10px;
}
.item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
.item-main {
  min-width: 0;
}
.badge {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-primary);
}
.title {
  display: block;
  margin: 2px 0;
}
.meta {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.85rem;
}
.item-actions,
.confirm {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.confirm span {
  font-size: 0.85rem;
  color: var(--color-muted);
}
.link {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  color: var(--color-primary);
  text-decoration: none;
  font-size: 0.9rem;
}
.link.danger {
  color: #dc2626;
}
.link:disabled {
  opacity: 0.6;
  cursor: default;
}
.err {
  color: #dc2626;
}
</style>
