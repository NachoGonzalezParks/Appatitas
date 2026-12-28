<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  getPassportByHash,
  type PassportData,
  type PassportHealthRecord,
} from '@/bc03-health/services/passport.service'


// HU-011 — Pasaporte de salud público (ruta /passport/:hash, SIN sesión · RN-009).
// La página es de solo lectura: muestra los datos de la mascota y su historial de
// salud a quien tenga el enlace, mientras no haya expirado (RN-008).
const route = useRoute()
const hash = route.params.hash as string

const loading = ref(true)
// El bucket `pets` es privado: sin sesión la foto puede no cargar (depende de dev1).
const photoFailed = ref(false)
const data = ref<PassportData | null>(null)

onMounted(async () => {
  const { data: d } = await getPassportByHash(hash)
  data.value = d
  loading.value = false
})

const SPECIES_LABEL: Record<string, string> = { perro: 'Perro', gato: 'Gato', otro: 'Otro' }
const TYPE_LABEL: Record<string, string> = {
  vaccination: 'Vacuna',
  deworming: 'Desparasitación',
  clinical_visit: 'Visita clínica',
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const [y, m, d] = value.split('-')
  return `${d}/${m}/${y}`
}

// RN-022 — alerta visual de vencimiento (< 30 días o vencida).
function alertFor(r: PassportHealthRecord): string | null {
  if (!r.next_due_date) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(`${r.next_due_date}T00:00:00`)
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000)
  if (days <= 0) return '⚠️ VENCIDA'
  if (days < 30) return `⚠️ Vence en ${days} día${days === 1 ? '' : 's'}`
  return null
}

function titleOf(r: PassportHealthRecord): string {
  if (r.type === 'vaccination') return r.vaccine_type || 'Vacuna'
  if (r.type === 'deworming')
    return r.deworming_type ? `Desparasitación (${r.deworming_type})` : 'Desparasitación'
  return r.visit_reason || 'Visita clínica'
}

const pet = computed(() => data.value?.pet ?? null)
const records = computed(() => data.value?.healthRecords ?? [])

// Próximos vencimientos (los que tienen next_due_date), ordenados por fecha.
const upcoming = computed(() =>
  records.value
    .filter((r) => r.next_due_date)
    .sort((a, b) => (a.next_due_date! < b.next_due_date! ? -1 : 1)),
)
</script>

<template>
  <main class="passport">
    <p v-if="loading" class="state">Cargando pasaporte…</p>

    <section v-else-if="!pet" class="state expired">
      <span class="emoji" aria-hidden="true">🔒</span>
      <h1>Enlace no disponible</h1>
      <p>Este enlace de pasaporte expiró o no existe.</p>
    </section>

    <template v-else>
      <header class="pet-head">
        <div class="avatar">
          <img v-if="pet.photo_url && !photoFailed" :src="pet.photo_url" alt="" @error="photoFailed = true" />
          <span v-else aria-hidden="true">🐾</span>
        </div>
        <div>
          <h1>{{ pet.name }}</h1>
          <p class="sub">
            {{ SPECIES_LABEL[pet.species] ?? pet.species }}
            <span v-if="pet.breed"> · {{ pet.breed }}</span>
          </p>
        </div>
      </header>

      <dl class="facts">
        <div v-if="pet.birth_date"><dt>Nacimiento</dt><dd>{{ formatDate(pet.birth_date) }}</dd></div>
        <div v-if="pet.sex"><dt>Sexo</dt><dd>{{ pet.sex }}</dd></div>
        <div v-if="pet.weight_kg != null"><dt>Peso</dt><dd>{{ pet.weight_kg }} kg</dd></div>
        <div v-if="pet.color_marks"><dt>Color / marcas</dt><dd>{{ pet.color_marks }}</dd></div>
        <div v-if="pet.microchip_id"><dt>Microchip</dt><dd>{{ pet.microchip_id }}</dd></div>
      </dl>

      <section v-if="upcoming.length" class="block">
        <h2>Próximos vencimientos</h2>
        <ul class="due-list">
          <li v-for="r in upcoming" :key="r.id">
            <span>{{ titleOf(r) }} — {{ formatDate(r.next_due_date) }}</span>
            <span v-if="alertFor(r)" class="alert">{{ alertFor(r) }}</span>
          </li>
        </ul>
      </section>

      <section class="block">
        <h2>Historial de salud</h2>
        <p v-if="records.length === 0" class="muted">Sin registros de salud.</p>
        <ul v-else class="list">
          <li v-for="r in records" :key="r.id" class="item">
            <span class="badge">{{ TYPE_LABEL[r.type] ?? r.type }}</span>
            <strong>{{ titleOf(r) }}</strong>
            <p class="meta">
              Aplicada: {{ formatDate(r.applied_date) }}
              <span v-if="r.next_due_date"> · Próxima: {{ formatDate(r.next_due_date) }}</span>
              <span v-if="r.vet_name"> · {{ r.vet_name }}</span>
            </p>
          </li>
        </ul>
      </section>

      <footer class="foot">
        <p>Pasaporte compartido desde APPATITAS · solo lectura</p>
      </footer>
    </template>
  </main>
</template>

<style scoped>
.passport {
  max-width: 560px;
  margin: 0 auto;
  padding: 8px 0 40px;
}
.state {
  text-align: center;
  color: var(--color-muted);
  padding: 48px 0;
}
.state.expired .emoji {
  font-size: 40px;
}
.pet-head {
  display: flex;
  align-items: center;
  gap: 14px;
}
.avatar {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  overflow: hidden;
  background: #f1f5f9;
  display: grid;
  place-items: center;
  font-size: 30px;
  flex-shrink: 0;
}
.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pet-head h1 {
  margin: 0;
}
.sub {
  margin: 2px 0 0;
  color: var(--color-muted);
}
.facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
  margin: 20px 0;
}
.facts dt {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-muted);
}
.facts dd {
  margin: 2px 0 0;
  font-weight: 600;
}
.block {
  margin-top: 24px;
}
.block h2 {
  font-size: 1.05rem;
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 6px;
}
.due-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 8px;
}
.due-list li {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
.alert {
  font-weight: 600;
  color: #b45309;
  white-space: nowrap;
}
.list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 10px;
}
.item {
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
.badge {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-primary);
}
.item strong {
  display: block;
  margin: 2px 0;
}
.meta {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.85rem;
}
.muted {
  color: var(--color-muted);
}
.foot {
  margin-top: 32px;
  text-align: center;
  color: var(--color-muted);
  font-size: 0.8rem;
}
</style>
