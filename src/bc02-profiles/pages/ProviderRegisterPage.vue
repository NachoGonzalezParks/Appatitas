<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ensureProviderRole,
  getMyProvider,
  PROVIDER_CATEGORIES,
  registerProvider,
} from '../services/provider.service'
import CoverageMap from '../components/CoverageMap.vue'
import LocationPicker, { type PickedLocation } from '@/bc04-community/components/LocationPicker.vue'
import { hasRole, setActiveRole } from '@/stores/auth.store'

// HU-005 — Registro de Proveedor. Todos los campos son requeridos por el SDD.
const DESCRIPTION_MAX = 500
const router = useRouter()

const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const location = ref<PickedLocation | null>(null)
const form = reactive({
  businessName: '',
  description: '',
  categories: [] as string[],
  cuitDni: '',
  radiusKm: 5 as number | '',
})

onMounted(async () => {
  const { data } = await getMyProvider()
  if (data) {
    // Un alta anterior pudo cortarse antes de asignar el rol.
    if (!hasRole('provider')) await ensureProviderRole()
    await router.replace({ name: 'my-business' })
    return
  }
  loading.value = false
})

const canSubmit = computed(
  () =>
    form.businessName.trim() !== '' &&
    form.description.trim() !== '' &&
    form.categories.length > 0 &&
    form.cuitDni.trim() !== '' &&
    Number(form.radiusKm) > 0 &&
    location.value !== null,
)

// Al mover el pin, el punto deja de ser el centro del barrio elegido pero el barrio queda
// como referencia para el Admin.
function onMovePin(point: { lat: number; lng: number }) {
  if (location.value) location.value = { ...location.value, ...point }
}

async function onSubmit() {
  if (!canSubmit.value || !location.value || saving.value) return
  saving.value = true
  error.value = null
  const { error: err } = await registerProvider({
    ...form,
    radiusKm: Number(form.radiusKm),
    location: location.value,
  })
  saving.value = false
  if (err) {
    error.value = 'No se pudo completar el registro. Intentá de nuevo.'
    return
  }
  setActiveRole('provider')
  await router.push({ name: 'my-business' })
}
</script>

<template>
  <section class="page">
    <RouterLink class="back" :to="{ name: 'home' }">← Inicio</RouterLink>
    <h1>Registrá tu negocio</h1>
    <p v-if="loading" class="muted">Cargando…</p>

    <form v-else class="form" @submit.prevent="onSubmit">
      <p class="muted">Vamos a revisar tus datos antes de mostrarte en las búsquedas.</p>

      <label class="field">
        <span>Nombre del negocio *</span>
        <input v-model="form.businessName" name="business" type="text" />
      </label>

      <fieldset class="field">
        <legend>Servicios que ofrecés *</legend>
        <label v-for="c in PROVIDER_CATEGORIES" :key="c" class="check">
          <input v-model="form.categories" type="checkbox" :value="c" /> {{ c }}
        </label>
      </fieldset>

      <label class="field">
        <span>Descripción *</span>
        <textarea v-model="form.description" rows="4" :maxlength="DESCRIPTION_MAX"></textarea>
        <small class="muted">{{ form.description.length }}/{{ DESCRIPTION_MAX }}</small>
      </label>

      <label class="field">
        <span>CUIT o DNI *</span>
        <input v-model="form.cuitDni" name="cuit" type="text" />
        <small class="muted">Lo usa el equipo para validar tu registro.</small>
      </label>

      <label class="field">
        <span>Radio de cobertura (km) *</span>
        <input v-model.number="form.radiusKm" name="radius" type="number" min="1" step="1" />
      </label>

      <div class="field">
        <span>Ubicación *</span>
        <LocationPicker @update:location="location = $event" />
        <template v-if="location">
          <CoverageMap :point="location" :radius-km="Number(form.radiusKm)" @move="onMovePin" />
          <small class="muted">Tocá el mapa para ajustar el punto exacto.</small>
        </template>
      </div>

      <p v-if="error" class="err" role="alert">{{ error }}</p>
      <button type="submit" class="primary" :disabled="saving || !canSubmit">
        {{ saving ? 'Enviando…' : 'Enviar a revisión' }}
      </button>
    </form>
  </section>
</template>

<style scoped src="../styles/provider.css"></style>
