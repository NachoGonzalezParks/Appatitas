<script setup lang="ts">
import { ref } from 'vue'
import { CORDOBA_NEIGHBORHOODS, findNeighborhood } from '@/bc02-profiles/data/cordoba-neighborhoods'

// Selector de ubicación sin mapa (HU-012/014). Toma el punto por geolocalización
// del navegador o por barrio de Córdoba (centroide). Cuando dev1 provea la RPC
// geoespacial, se sumará selección por pin en un mapa (Leaflet).
export interface PickedLocation {
  lat: number
  lng: number
  address: string | null
  neighborhood: string | null
}

const emit = defineEmits<{ (e: 'update:location', loc: PickedLocation | null): void }>()

const label = ref('')
const busy = ref(false)
const error = ref<string | null>(null)

function useGeo() {
  error.value = null
  if (!navigator.geolocation) {
    error.value = 'Tu navegador no permite geolocalización. Elegí un barrio.'
    return
  }
  busy.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      busy.value = false
      const loc: PickedLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        address: null,
        neighborhood: null,
      }
      label.value = `Ubicación actual (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)})`
      emit('update:location', loc)
    },
    () => {
      busy.value = false
      error.value = 'No pudimos obtener tu ubicación. Elegí un barrio.'
    },
    { enableHighAccuracy: true, timeout: 10_000 },
  )
}

function onNeighborhood(e: Event) {
  const name = (e.target as HTMLSelectElement).value
  if (!name) {
    label.value = ''
    emit('update:location', null)
    return
  }
  const nb = findNeighborhood(name)
  if (nb) {
    label.value = `Barrio: ${name}`
    emit('update:location', { lat: nb.lat, lng: nb.lng, address: null, neighborhood: name })
  }
}
</script>

<template>
  <div class="loc">
    <div class="row">
      <button type="button" class="geo" :disabled="busy" @click="useGeo">
        📍 {{ busy ? 'Obteniendo…' : 'Usar mi ubicación' }}
      </button>
      <span class="sep">o</span>
      <select @change="onNeighborhood">
        <option value="">Elegí un barrio…</option>
        <option v-for="n in CORDOBA_NEIGHBORHOODS" :key="n.name" :value="n.name">{{ n.name }}</option>
      </select>
    </div>
    <p v-if="label" class="ok">✓ {{ label }}</p>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.loc {
  display: grid;
  gap: 6px;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.geo {
  padding: 9px 12px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-bg);
  cursor: pointer;
}
.geo:disabled {
  opacity: 0.6;
}
.sep {
  color: var(--color-muted);
}
.row select {
  padding: 9px 10px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  flex: 1;
  min-width: 140px;
}
.ok {
  margin: 0;
  color: #15803d;
  font-size: 0.9rem;
}
.err {
  margin: 0;
  color: #dc2626;
  font-size: 0.9rem;
}
</style>
