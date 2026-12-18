<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  createHealthRecord,
  updateHealthRecord,
  getHealthRecord,
} from '@/bc03-health/services/health.service'
import { isValidIsoDate, todayIso } from '@/shared/validation/date'

// HU-008 (S2-02) — Registrar / editar una desparasitación.
const route = useRoute()
const router = useRouter()
const petId = computed(() => route.params.petId as string)
const recordId = computed(() => route.params.recordId as string | undefined)
const isEdit = computed(() => Boolean(recordId.value))

// RN-011 — frecuencias válidas (selector fijo, sin texto libre).
const FREQUENCIES = [15, 30, 60, 90, 180] as const
const DEWORMING_TYPES = [
  { value: 'interna', label: 'Interna' },
  { value: 'externa', label: 'Externa' },
  { value: 'ambas', label: 'Ambas' },
] as const

const form = reactive({
  applied_date: '',
  deworming_type: '' as '' | 'interna' | 'externa' | 'ambas',
  frequency_days: 0,
  vet_name: '',
})

const saving = ref(false)
const error = ref<string | null>(null)

// RN-010 — next_due_date = applied_date + frequency_days (se calcula en el cliente).
// Cálculo en UTC para que no se corra un día según la zona horaria del navegador.
function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}

const nextDueDate = computed(() => {
  if (!form.applied_date || !form.frequency_days) return ''
  return addDays(form.applied_date, form.frequency_days)
})

function formatDate(value: string): string {
  if (!value) return '—'
  const [y, m, d] = value.split('-')
  return `${d}/${m}/${y}`
}

// La fecha de aplicación no puede ser futura ni tener un año inválido (RN QA-S2).
const appliedDateValid = computed(
  () => form.applied_date === '' || isValidIsoDate(form.applied_date, { max: todayIso() }),
)

const canSubmit = computed(
  () =>
    form.applied_date !== '' &&
    appliedDateValid.value &&
    form.deworming_type !== '' &&
    form.frequency_days > 0,
)

onMounted(async () => {
  if (!isEdit.value || !recordId.value) return
  const { data } = await getHealthRecord(recordId.value)
  if (data) {
    form.applied_date = data.applied_date ?? ''
    form.deworming_type = (data.deworming_type as typeof form.deworming_type) ?? ''
    form.frequency_days = data.frequency_days ?? 0
    form.vet_name = data.vet_name ?? ''
  }
})

async function onSubmit() {
  if (!canSubmit.value) return
  saving.value = true
  error.value = null

  const payload = {
    pet_id: petId.value,
    type: 'deworming' as const,
    applied_date: form.applied_date,
    next_due_date: nextDueDate.value,
    frequency_days: form.frequency_days,
    deworming_type: form.deworming_type || null,
    vet_name: form.vet_name.trim() || null,
  }

  const { error: err } =
    isEdit.value && recordId.value
      ? await updateHealthRecord(recordId.value, payload)
      : await createHealthRecord(payload)

  saving.value = false
  if (err) {
    error.value = 'No se pudo guardar la desparasitación. Intentá de nuevo.'
    return
  }
  router.push({ name: 'health-list', params: { petId: petId.value } })
}
</script>

<template>
  <section class="health-form">
    <RouterLink class="back" :to="{ name: 'health-list', params: { petId } }">← Volver a salud</RouterLink>
    <h1>{{ isEdit ? 'Editar desparasitación' : 'Nueva desparasitación' }}</h1>

    <form class="form" @submit.prevent="onSubmit">
      <label class="field">
        <span>Fecha de aplicación *</span>
        <input v-model="form.applied_date" type="date" :max="todayIso()" />
        <small v-if="!appliedDateValid" class="err">Ingresá una fecha válida (no futura).</small>
      </label>

      <label class="field">
        <span>Tipo *</span>
        <select v-model="form.deworming_type">
          <option value="">—</option>
          <option v-for="t in DEWORMING_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
      </label>

      <label class="field">
        <span>Frecuencia *</span>
        <select v-model.number="form.frequency_days">
          <option :value="0">—</option>
          <option v-for="f in FREQUENCIES" :key="f" :value="f">Cada {{ f }} días</option>
        </select>
      </label>

      <p v-if="nextDueDate" class="next-due">
        Próxima dosis: <strong>{{ formatDate(nextDueDate) }}</strong>
        <small class="muted">(calculada automáticamente)</small>
      </p>

      <label class="field">
        <span>Veterinario/a <small class="muted">(opcional)</small></span>
        <input v-model="form.vet_name" type="text" placeholder="Nombre del veterinario/a" />
      </label>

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
.next-due {
  margin: 0;
  padding: 10px 12px;
  background: var(--color-bg, #f8fafc);
  border: 1px dashed var(--color-border);
  border-radius: 8px;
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
