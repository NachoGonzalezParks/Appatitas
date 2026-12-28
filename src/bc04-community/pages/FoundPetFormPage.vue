<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import {
  createFoundReport,
  uploadReportPhoto,
} from '@/bc04-community/services/lost-report.service'
import LocationPicker, { type PickedLocation } from '@/bc04-community/components/LocationPicker.vue'
import { isValidIsoDate, todayIso } from '@/shared/validation/date'

// HU-014 — Reportar mascota encontrada en la vía pública. Formulario público
// (ciudadano anónimo). Guarda vía RPC `create_found_report`: crea la ubicación y
// el reporte juntos, porque `locations` no admite INSERT anónimo (015_rls).
// Al guardar, el backend (webhooks de base, dev3) evalúa coincidencias con
// reportes de pérdida cercanos (motor de matches, radio 3 km).
const SPECIES = [
  { value: 'perro', label: 'Perro' },
  { value: 'gato', label: 'Gato' },
  { value: 'otro', label: 'Otro' },
]

const location = ref<PickedLocation | null>(null)
const photo = ref<File | null>(null)
const photoWarning = ref<string | null>(null)
const saving = ref(false)
const done = ref(false)
const error = ref<string | null>(null)

const form = reactive({
  species: 'perro',
  description: '',
  found_date: todayIso(),
  contact_phone: '',
})

const dateValid = computed(() => isValidIsoDate(form.found_date, { max: todayIso() }))

const canSubmit = computed(
  () => form.species !== '' && form.contact_phone.trim() !== '' && dateValid.value,
)

function onPhotoChange(e: Event) {
  photoWarning.value = null
  const file = (e.target as HTMLInputElement).files?.[0] ?? null
  if (!file) {
    photo.value = null
    return
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    photoWarning.value = 'Formato no admitido (JPG, PNG o WEBP).'
    photo.value = null
    return
  }
  if (file.size > 3 * 1024 * 1024) {
    photoWarning.value = 'La imagen supera los 3 MB.'
    photo.value = null
    return
  }
  photo.value = file
}

async function onSubmit() {
  if (!canSubmit.value) return
  saving.value = true
  error.value = null

  // Foto (opcional): se sube primero al bucket público `reports`.
  let photoUrl: string | null = null
  if (photo.value) {
    const { url, error: upErr } = await uploadReportPhoto(photo.value)
    if (upErr) {
      saving.value = false
      error.value = upErr.message || 'No se pudo subir la foto.'
      return
    }
    photoUrl = url
  }

  const { error: err } = await createFoundReport({
    species: form.species,
    incidentDate: form.found_date,
    contactPhone: form.contact_phone,
    behavior: form.description.trim() || null, // descripción física breve
    lat: location.value?.lat ?? null,
    lng: location.value?.lng ?? null,
    neighborhood: location.value?.neighborhood ?? null,
    photoUrl,
  })

  saving.value = false
  if (err) {
    error.value = 'No se pudo enviar el reporte. Intentá de nuevo.'
    return
  }
  done.value = true
}
</script>

<template>
  <section class="report-form">
    <RouterLink class="back" :to="{ name: 'community-map' }">← Mapa comunitario</RouterLink>
    <h1>Reportar mascota encontrada</h1>

    <div v-if="done" class="success" role="status">
      <span class="emoji" aria-hidden="true">🙌</span>
      <h2>¡Gracias por ayudar!</h2>
      <p>Registramos el hallazgo. Si coincide con una mascota buscada en la zona, avisaremos a su familia.</p>
      <RouterLink class="save" :to="{ name: 'community-map' }">Ver el mapa comunitario</RouterLink>
    </div>

    <form v-else class="form" @submit.prevent="onSubmit">
      <p class="muted">No necesitás cuenta. Con estos datos ayudamos a reunir a la mascota con su familia.</p>

      <label class="field">
        <span>Especie *</span>
        <select v-model="form.species">
          <option v-for="s in SPECIES" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </label>

      <label class="field">
        <span>Descripción física</span>
        <textarea v-model="form.description" rows="2" placeholder="Ej: perro marrón, collar rojo, mediano"></textarea>
      </label>

      <label class="field">
        <span>Foto <small class="muted">(opcional · JPG, PNG o WEBP · 3 MB)</small></span>
        <input type="file" accept="image/jpeg,image/png,image/webp" @change="onPhotoChange" />
        <small v-if="photo" class="ok">✓ {{ photo.name }}</small>
        <small v-if="photoWarning" class="err-hint">{{ photoWarning }}</small>
      </label>

      <label class="field">
        <span>¿Cuándo lo encontraste? *</span>
        <input v-model="form.found_date" type="date" :max="todayIso()" />
        <small v-if="!dateValid" class="err-hint">Ingresá una fecha válida (no futura).</small>
      </label>

      <label class="field">
        <span>¿Dónde lo encontraste?</span>
        <LocationPicker @update:location="location = $event" />
        <small class="muted">Nos ayuda a buscar coincidencias cerca (3 km).</small>
      </label>

      <label class="field">
        <span>Tu teléfono de contacto *</span>
        <input v-model="form.contact_phone" type="tel" placeholder="Ej: 351..." />
      </label>

      <p v-if="error" class="err" role="alert">{{ error }}</p>

      <div class="actions">
        <RouterLink class="cancel" :to="{ name: 'community-map' }">Cancelar</RouterLink>
        <button type="submit" class="save" :disabled="saving || !canSubmit">
          {{ saving ? 'Enviando…' : 'Enviar reporte' }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.report-form {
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
.muted {
  color: var(--color-muted);
}
.form {
  display: grid;
  gap: 14px;
}
.field {
  display: grid;
  gap: 6px;
}
.field span {
  font-weight: 600;
  font-size: 0.9rem;
}
.field input,
.field select,
.field textarea {
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 1rem;
  font-family: inherit;
}
.success {
  text-align: center;
  padding: 24px 0;
  display: grid;
  gap: 8px;
  justify-items: center;
}
.success .emoji {
  font-size: 40px;
}
.ok {
  color: #15803d;
}
.err {
  color: #dc2626;
  margin: 0;
}
.err-hint {
  color: #dc2626;
}
.actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 4px;
}
.cancel {
  color: var(--color-muted);
  text-decoration: none;
}
.save {
  padding: 11px 18px;
  border: none;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
}
.save:disabled {
  opacity: 0.6;
}
</style>
