<script setup lang="ts">
import { ref, computed } from 'vue'
import { authStore } from '@/stores/auth.store'
import {
  closeLostReport,
  type LostReportWithLocation,
} from '@/bc04-community/services/lost-report.service'

// Tarjeta de un reporte de la comunidad (HU-013 "tarjeta flotante" + HU-015 cierre).
// Acciones embebidas (sin ruta de detalle, para respetar los accesos públicos del
// SDD §2.3): "Tengo información" abre WhatsApp; el dueño puede marcar "Encontrada".
// No se muestra el teléfono crudo (privacidad): va dentro del link de WhatsApp.
const props = defineProps<{ report: LostReportWithLocation }>()
const emit = defineEmits<{ (e: 'closed', id: string): void }>()

const SPECIES_LABEL: Record<string, string> = { perro: 'Perro', gato: 'Gato', otro: 'Otro' }

const closing = ref(false)
const error = ref<string | null>(null)

function formatDate(value: string | null): string {
  if (!value) return '—'
  const [y, m, d] = value.split('-')
  return `${d}/${m}/${y}`
}

// Link de WhatsApp (Q5). Normaliza a dígitos; antepone 54 (Argentina) si falta.
const whatsappUrl = computed(() => {
  let digits = (props.report.contact_phone ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (!digits.startsWith('54')) digits = `54${digits}`
  return `https://wa.me/${digits}`
})

const isOwner = computed(
  () => !!authStore.user && props.report.user_id === authStore.user.id,
)

async function onClose() {
  closing.value = true
  error.value = null
  const { error: err } = await closeLostReport(props.report.id)
  closing.value = false
  if (err) {
    error.value = 'No se pudo cerrar el reporte.'
    return
  }
  emit('closed', props.report.id)
}
</script>

<template>
  <article class="card">
    <div class="top">
      <div class="thumb">
        <img v-if="report.photo_url" :src="report.photo_url" alt="" />
        <span v-else aria-hidden="true">🐾</span>
      </div>
      <div class="body">
        <strong>{{ report.name }}</strong>
        <p class="meta">
          {{ SPECIES_LABEL[report.species] ?? report.species }}
          <span v-if="report.breed"> · {{ report.breed }}</span>
          <span v-if="report.color"> · {{ report.color }}</span>
        </p>
        <p class="meta">
          Visto: {{ formatDate(report.incident_date) }}
          <span v-if="report.locations?.neighborhood"> · {{ report.locations.neighborhood }}</span>
          <span v-else-if="report.locations?.address"> · {{ report.locations.address }}</span>
        </p>
        <p v-if="report.reward_ars" class="reward">Recompensa: ${{ report.reward_ars }}</p>
        <p v-if="report.behavior" class="behavior">{{ report.behavior }}</p>
      </div>
    </div>

    <div class="actions">
      <a v-if="whatsappUrl" class="wa" :href="whatsappUrl" target="_blank" rel="noopener noreferrer">
        💬 Tengo información
      </a>
      <button v-if="isOwner" type="button" class="close-btn" :disabled="closing" @click="onClose">
        {{ closing ? 'Cerrando…' : '✓ Encontrada' }}
      </button>
    </div>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
  </article>
</template>

<style scoped>
.card {
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
.top {
  display: flex;
  gap: 12px;
}
.thumb {
  width: 64px;
  height: 64px;
  border-radius: 10px;
  overflow: hidden;
  background: #f1f5f9;
  display: grid;
  place-items: center;
  font-size: 26px;
  flex-shrink: 0;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.body strong {
  display: block;
}
.meta {
  margin: 2px 0;
  color: var(--color-muted);
  font-size: 0.85rem;
}
.reward {
  margin: 2px 0 0;
  color: #b45309;
  font-size: 0.85rem;
  font-weight: 600;
}
.behavior {
  margin: 6px 0 0;
  font-size: 0.9rem;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.wa {
  flex: 1;
  text-align: center;
  padding: 9px;
  border-radius: 8px;
  background: #22c55e;
  color: #fff;
  font-weight: 600;
  text-decoration: none;
  font-size: 0.9rem;
}
.close-btn {
  padding: 9px 12px;
  border: 1px solid var(--color-primary);
  border-radius: 8px;
  background: var(--color-bg);
  color: var(--color-primary);
  font-weight: 600;
  cursor: pointer;
  font-size: 0.9rem;
}
.close-btn:disabled {
  opacity: 0.6;
}
.err {
  color: #dc2626;
  margin: 6px 0 0;
  font-size: 0.85rem;
}
</style>
