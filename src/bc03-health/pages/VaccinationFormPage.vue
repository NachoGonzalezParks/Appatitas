<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  createHealthRecord,
  updateHealthRecord,
  getHealthRecord,
} from '@/bc03-health/services/health.service'
import { isValidIsoDate, todayIso } from '@/shared/validation/date'

// HU-007 (S2-01) — Registrar / editar una vacuna de la mascota.
const route = useRoute()
const router = useRouter()
const petId = computed(() => route.params.petId as string)
const recordId = computed(() => route.params.recordId as string | undefined)
const isEdit = computed(() => Boolean(recordId.value))

// Tipos de vacuna sugeridos (el campo admite texto libre; estos son accesos rápidos).
const VACCINE_TYPES = ['Antirrábica', 'Séxtuple', 'Bordetella', 'Leishmaniasis', 'Otra']

const form = reactive({
  applied_date: '',
  vaccine_type: '',
  next_due_date: '',
  vet_name: '',
  batch_number: '',
})

const saving = ref(false)
const error = ref<string | null>(null)

// Fechas válidas: aplicación no futura y vencimiento con año válido (RN QA-S2).
const datesValid = computed(
  () =>
    isValidIsoDate(form.applied_date, { max: todayIso() }) && isValidIsoDate(form.next_due_date),
)

const canSubmit = computed(
  () =>
    form.applied_date !== '' &&
    form.vaccine_type !== '' &&
    form.next_due_date !== '' &&
    datesValid.value,
)

// En modo edición, precarga los datos del registro.
onMounted(async () => {
  if (!isEdit.value || !recordId.value) return
  const { data } = await getHealthRecord(recordId.value)
  if (data) {
    form.applied_date = data.applied_date ?? ''
    form.vaccine_type = data.vaccine_type ?? ''
    form.next_due_date = data.next_due_date ?? ''
    form.vet_name = data.vet_name ?? ''
    form.batch_number = data.batch_number ?? ''
  }
})

async function onSubmit() {
  if (!canSubmit.value) return
  saving.value = true
  error.value = null

  const payload = {
    pet_id: petId.value,
    type: 'vaccination' as const,
    applied_date: form.applied_date,
    next_due_date: form.next_due_date,
    vaccine_type: form.vaccine_type,
    vet_name: form.vet_name.trim() || null,
    batch_number: form.batch_number.trim() || null,
  }

  const { error: err } =
    isEdit.value && recordId.value
      ? await updateHealthRecord(recordId.value, payload)
      : await createHealthRecord(payload)

  saving.value = false
  if (err) {
    error.value = 'No se pudo guardar la vacuna. Intentá de nuevo.'
    return
  }
  router.push({ name: 'health-list', params: { petId: petId.value } })
}
</script>

<template>
  <section class="health-form">
    <RouterLink class="back" :to="{ name: 'health-list', params: { petId } }">← Volver a salud</RouterLink>
    <h1>{{ isEdit ? 'Editar vacuna' : 'Nueva vacuna' }}</h1>

    <form class="form" @submit.prevent="onSubmit">
      <label class="field">
        <span>Fecha de aplicación *</span>
        <input v-model="form.applied_date" type="date" :max="todayIso()" />
      </label>

      <label class="field">
        <span>Tipo de vacuna *</span>
        <select v-model="form.vaccine_type">
          <option value="">—</option>
          <option v-for="t in VACCINE_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </label>

      <label class="field">
        <span>Próximo vencimiento *</span>
        <input v-model="form.next_due_date" type="date" />
        <small class="muted">Te vamos a recordar antes de esta fecha.</small>
      </label>

      <label class="field">
        <span>Veterinario/a <small class="muted">(opcional)</small></span>
        <input v-model="form.vet_name" type="text" placeholder="Nombre del veterinario/a" />
      </label>

      <label class="field">
        <span>Lote <small class="muted">(opcional)</small></span>
        <input v-model="form.batch_number" type="text" placeholder="Número de lote" />
      </label>

      <p
        v-if="!datesValid && (form.applied_date !== '' || form.next_due_date !== '')"
        class="err"
        role="alert"
      >
        Revisá las fechas: la aplicación no puede ser futura y el año debe ser válido.
      </p>
      <p v-if="error" class="err" role="alert">{{ error }}</p>

      <div class="actions">
        <RouterLink class="cancel" :to="{ name: 'health-list', params: { petId } }">Cancelar</RouterLink>
        <button type="submit" class="save" :disabled="saving || !canSubmit">
          {{ saving ? 'Guardando…' : 'Guardar' }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.health-form {
  max-width: 480px;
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
.field select {
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 1rem;
}
.err {
  color: #dc2626;
  margin: 0;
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
