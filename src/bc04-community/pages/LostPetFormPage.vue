<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { authStore } from '@/stores/auth.store'
import { petStore, loadPets } from '@/stores/pet.store'
import {
  createLostReport,
  createLocation,
  uploadReportPhoto,
} from '@/bc04-community/services/lost-report.service'
import LocationPicker, { type PickedLocation } from '@/bc04-community/components/LocationPicker.vue'
import { isValidIsoDate, todayIso } from '@/shared/validation/date'

// HU-012 — Reportar mascota perdida (Tutor autenticado). Puede vincularse a una
// mascota registrada (precarga datos + foto) o cargarse de cero (anónima).
const router = useRouter()

const SPECIES = [
  { value: 'perro', label: 'Perro' },
  { value: 'gato', label: 'Gato' },
  { value: 'otro', label: 'Otro' },
]

const linkedPetId = ref<string>('') // '' = cargar de cero
const location = ref<PickedLocation | null>(null)
const photo = ref<File | null>(null)
const photoWarning = ref<string | null>(null)
const saving = ref(false)
const error = ref<string | null>(null)

const form = reactive({
  name: '',
  species: 'perro',
  breed: '',
  color: '',
  sex: '',
  incident_date: todayIso(),
  behavior: '',
  contact_phone: '',
  reward_ars: null as number | null,
})

onMounted(() => {
  if (petStore.pets.length === 0) loadPets()
})

// Al elegir una mascota registrada, precarga sus datos (editables).
function onPickPet() {
  skipPetPhoto.value = false
  const pet = petStore.pets.find((p) => p.id === linkedPetId.value)
  if (!pet) return
  form.name = pet.name
  form.species = pet.species
  form.breed = pet.breed ?? ''
  form.color = pet.color_marks ?? ''
  form.sex = pet.sex ?? ''
}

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

const dateValid = computed(
  () => isValidIsoDate(form.incident_date, { max: todayIso() }),
)

const canSubmit = computed(
  () =>
    form.name.trim() !== '' &&
    form.species !== '' &&
    form.contact_phone.trim() !== '' &&
    dateValid.value,
)

// Tras un fallo al copiar la foto, el siguiente envío publica sin ella: un reporte de
// mascota perdida es urgente y no puede quedar trabado por la imagen.
const skipPetPhoto = ref(false)

async function copyPetPhoto(signedUrl: string): Promise<string | null> {
  try {
    const res = await fetch(signedUrl)
    if (!res.ok) return null
    const blob = await res.blob()
    const { url } = await uploadReportPhoto(new File([blob], 'foto', { type: blob.type }))
    return url
  } catch {
    return null
  }
}

async function onSubmit() {
  if (!canSubmit.value) return
  saving.value = true
  error.value = null

  // 1) Foto: la subida manual manda; si no hay y se vinculó una mascota, se copia la
  //    suya al bucket público `reports` (la original es privada y nadie más la vería).
  let photoUrl: string | null = null
  if (photo.value) {
    const { url, error: upErr } = await uploadReportPhoto(photo.value)
    if (upErr) {
      saving.value = false
      error.value = upErr.message || 'No se pudo subir la foto.'
      return
    }
    photoUrl = url
  } else {
    const pet = petStore.pets.find((p) => p.id === linkedPetId.value)
    if (pet?.photo_url && !skipPetPhoto.value) {
      photoUrl = await copyPetPhoto(pet.photo_url)
      if (!photoUrl) {
        saving.value = false
        skipPetPhoto.value = true
        error.value = 'No pudimos usar la foto de la mascota. Subí una, o publicá de nuevo para seguir sin foto.'
        return
      }
    }
  }

  // 2) Ubicación (opcional): si el usuario eligió un punto, se crea la fila.
  let locationId: string | null = null
  if (location.value) {
    const { data: loc, error: locErr } = await createLocation(location.value)
    if (locErr || !loc) {
      saving.value = false
      error.value = 'No se pudo guardar la ubicación. Intentá de nuevo.'
      return
    }
    locationId = loc.id
  }

  const { data, error: err } = await createLostReport({
    type: 'lost',
    status: 'lost',
    user_id: authStore.user?.id ?? null,
    pet_id: linkedPetId.value || null,
    name: form.name.trim(),
    species: form.species,
    breed: form.breed.trim() || null,
    color: form.color.trim() || null,
    sex: form.sex || null,
    incident_date: form.incident_date,
    location_id: locationId,
    behavior: form.behavior.trim() || null,
    contact_phone: form.contact_phone.trim(),
    reward_ars: form.reward_ars,
    photo_url: photoUrl,
  })

  saving.value = false
  if (err || !data) {
    error.value = 'No se pudo publicar el reporte. Intentá de nuevo.'
    return
  }
  router.push({ name: 'community-map' })
}
</script>

<template>
  <section class="report-form">
    <RouterLink class="back" :to="{ name: 'community-map' }">← Mapa comunitario</RouterLink>
    <h1>Reportar mascota perdida</h1>

    <form class="form" @submit.prevent="onSubmit">
      <label class="field">
        <span>¿Es una mascota registrada?</span>
        <select v-model="linkedPetId" @change="onPickPet">
          <option value="">Cargar de cero</option>
          <option v-for="p in petStore.pets" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
        <small class="muted">Si la elegís, usamos sus datos y su foto.</small>
      </label>

      <label class="field">
        <span>Nombre *</span>
        <input v-model="form.name" type="text" placeholder="Nombre de la mascota" />
      </label>

      <div class="grid2">
        <label class="field">
          <span>Especie *</span>
          <select v-model="form.species">
            <option v-for="s in SPECIES" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
        <label class="field">
          <span>Sexo</span>
          <select v-model="form.sex">
            <option value="">—</option>
            <option value="macho">Macho</option>
            <option value="hembra">Hembra</option>
          </select>
        </label>
      </div>

      <div class="grid2">
        <label class="field">
          <span>Raza</span>
          <input v-model="form.breed" type="text" placeholder="Raza o mestizo" />
        </label>
        <label class="field">
          <span>Color / señas</span>
          <input v-model="form.color" type="text" placeholder="Ej: atigrado, mancha blanca" />
        </label>
      </div>

      <label class="field">
        <span>Foto <small class="muted">(opcional · JPG, PNG o WEBP · 3 MB)</small></span>
        <input type="file" accept="image/jpeg,image/png,image/webp" @change="onPhotoChange" />
        <small v-if="photo" class="ok">✓ {{ photo.name }}</small>
        <small v-else-if="linkedPetId" class="muted">Si no subís una, usamos la foto de la mascota.</small>
        <small v-if="photoWarning" class="err-hint">{{ photoWarning }}</small>
      </label>

      <label class="field">
        <span>¿Cuándo se perdió? *</span>
        <input v-model="form.incident_date" type="date" :max="todayIso()" />
        <small v-if="!dateValid" class="err-hint">Ingresá una fecha válida (no futura).</small>
      </label>

      <label class="field">
        <span>Última ubicación conocida</span>
        <LocationPicker @update:location="location = $event" />
      </label>

      <label class="field">
        <span>Comportamiento / detalles</span>
        <textarea v-model="form.behavior" rows="2" placeholder="Ej: asustadizo, responde a su nombre"></textarea>
      </label>

      <div class="grid2">
        <label class="field">
          <span>Teléfono de contacto *</span>
          <input v-model="form.contact_phone" type="tel" placeholder="Ej: 351..." />
        </label>
        <label class="field">
          <span>Recompensa (ARS)</span>
          <input v-model.number="form.reward_ars" type="number" min="0" step="100" placeholder="Opcional" />
        </label>
      </div>

      <p v-if="error" class="err" role="alert">{{ error }}</p>

      <div class="actions">
        <RouterLink class="cancel" :to="{ name: 'community-map' }">Cancelar</RouterLink>
        <button type="submit" class="save" :disabled="saving || !canSubmit">
          {{ saving ? 'Publicando…' : 'Publicar reporte' }}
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
.grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.err {
  color: #dc2626;
  margin: 0;
}
.ok {
  color: #15803d;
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
}
.save:disabled {
  opacity: 0.6;
}
</style>
