<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  createHealthRecord,
  updateHealthRecord,
  getHealthRecord,
  uploadHealthAttachment,
  listHealthAttachments,
  type HealthAttachment,
} from '@/bc03-health/services/health.service'
import { isValidIsoDate, todayIso } from '@/shared/validation/date'

// HU-010 (S2-03) — Registrar / editar una consulta clínica, con adjuntos.
const route = useRoute()
const router = useRouter()
const petId = computed(() => route.params.petId as string)
const recordId = computed(() => route.params.recordId as string | undefined)
const isEdit = computed(() => Boolean(recordId.value))

// RN-023 — límites de adjuntos.
const MAX_FILES = 3
const MAX_SIZE = 5 * 1024 * 1024
const ALLOWED = ['application/pdf', 'image/png', 'image/jpeg']

const form = reactive({
  applied_date: '',
  vet_name: '',
  visit_reason: '',
  diagnosis: '',
  treatment: '',
  next_due_date: '',
})

const files = ref<File[]>([])
const existing = ref<HealthAttachment[]>([])
const saving = ref(false)
const error = ref<string | null>(null)
const attachWarning = ref<string | null>(null)

async function loadAttachments() {
  if (!recordId.value) return
  const { data } = await listHealthAttachments(petId.value, recordId.value)
  existing.value = data
}

// Fecha de consulta no futura; próxima cita (opcional) con año válido (RN QA-S2).
const datesValid = computed(
  () =>
    isValidIsoDate(form.applied_date, { max: todayIso() }) &&
    (form.next_due_date === '' || isValidIsoDate(form.next_due_date)),
)

const canSubmit = computed(
  () => form.applied_date !== '' && form.visit_reason.trim() !== '' && datesValid.value,
)

function onFilesChange(e: Event) {
  attachWarning.value = null
  const picked = Array.from((e.target as HTMLInputElement).files ?? [])
  const valid: File[] = []
  for (const f of picked) {
    if (!ALLOWED.includes(f.type)) {
      attachWarning.value = 'Solo se permiten archivos PDF, PNG o JPG.'
      continue
    }
    if (f.size > MAX_SIZE) {
      attachWarning.value = 'Cada archivo debe pesar 5 MB o menos.'
      continue
    }
    valid.push(f)
  }
  if (valid.length > MAX_FILES) {
    attachWarning.value = `Máximo ${MAX_FILES} archivos.`
  }
  files.value = valid.slice(0, MAX_FILES)
}

onMounted(async () => {
  if (!isEdit.value || !recordId.value) return
  const { data } = await getHealthRecord(recordId.value)
  if (data) {
    form.applied_date = data.applied_date ?? ''
    form.vet_name = data.vet_name ?? ''
    form.visit_reason = data.visit_reason ?? ''
    form.diagnosis = data.diagnosis ?? ''
    form.treatment = data.treatment ?? ''
    form.next_due_date = data.next_due_date ?? ''
  }
  await loadAttachments()
})

async function onSubmit() {
  if (!canSubmit.value) return
  saving.value = true
  error.value = null

  const payload = {
    pet_id: petId.value,
    type: 'clinical_visit' as const,
    applied_date: form.applied_date,
    next_due_date: form.next_due_date || null,
    vet_name: form.vet_name.trim() || null,
    visit_reason: form.visit_reason.trim(),
    diagnosis: form.diagnosis.trim() || null,
    treatment: form.treatment.trim() || null,
  }

  const { data, error: err } =
    isEdit.value && recordId.value
      ? await updateHealthRecord(recordId.value, payload)
      : await createHealthRecord(payload)

  if (err || !data) {
    saving.value = false
    error.value = 'No se pudo guardar la consulta. Intentá de nuevo.'
    return
  }

  // Adjuntos después del INSERT (sin rollback si fallan · plan S2-03).
  let failed = 0
  for (const f of files.value) {
    const { error: upErr } = await uploadHealthAttachment(petId.value, data.id, f)
    if (upErr) failed++
  }

  saving.value = false
  if (failed > 0) {
    attachWarning.value = `La consulta se guardó, pero ${failed} adjunto(s) no se pudieron subir.`
    return
  }
  router.push({ name: 'health-list', params: { petId: petId.value } })
}
</script>

<template>
  <section class="health-form">
    <RouterLink class="back" :to="{ name: 'health-list', params: { petId } }">← Volver a salud</RouterLink>
    <h1>{{ isEdit ? 'Editar consulta' : 'Nueva consulta clínica' }}</h1>

    <form class="form" @submit.prevent="onSubmit">
      <label class="field">
        <span>Fecha de la consulta *</span>
        <input v-model="form.applied_date" type="date" :max="todayIso()" />
      </label>

      <label class="field">
        <span>Motivo de la visita *</span>
        <input v-model="form.visit_reason" type="text" placeholder="Ej: control anual, vómitos…" />
      </label>

      <label class="field">
        <span>Veterinario/a <small class="muted">(opcional)</small></span>
        <input v-model="form.vet_name" type="text" placeholder="Nombre del veterinario/a" />
      </label>

      <label class="field">
        <span>Diagnóstico <small class="muted">(opcional)</small></span>
        <textarea v-model="form.diagnosis" rows="3" placeholder="Diagnóstico"></textarea>
      </label>

      <label class="field">
        <span>Tratamiento <small class="muted">(opcional)</small></span>
        <textarea v-model="form.treatment" rows="3" placeholder="Tratamiento prescrito"></textarea>
      </label>

      <label class="field">
        <span>Próxima cita <small class="muted">(opcional)</small></span>
        <input v-model="form.next_due_date" type="date" />
      </label>

      <div v-if="isEdit && existing.length" class="field">
        <span>Adjuntos guardados</span>
        <ul class="attachments">
          <li v-for="a in existing" :key="a.path">
            <a :href="a.url" target="_blank" rel="noopener noreferrer">📎 {{ a.name }}</a>
          </li>
        </ul>
        <small class="muted">Los enlaces son temporales (válidos ~10 min).</small>
      </div>

      <label class="field">
        <span>{{ isEdit && existing.length ? 'Agregar adjuntos' : 'Adjuntos' }} <small class="muted">(hasta 3 · PDF o imagen · 5 MB c/u)</small></span>
        <input type="file" multiple accept="application/pdf,image/png,image/jpeg" @change="onFilesChange" />
        <ul v-if="files.length" class="files">
          <li v-for="f in files" :key="f.name">{{ f.name }}</li>
        </ul>
      </label>

      <p
        v-if="!datesValid && (form.applied_date !== '' || form.next_due_date !== '')"
        class="err"
        role="alert"
      >
        Revisá las fechas: la consulta no puede ser futura y el año debe ser válido.
      </p>
      <p v-if="attachWarning" class="warn" role="alert">{{ attachWarning }}</p>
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
.field select,
.field textarea {
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 1rem;
  font-family: inherit;
}
.files {
  margin: 4px 0 0;
  padding-left: 18px;
  font-size: 0.85rem;
  color: var(--color-muted);
}
.attachments {
  margin: 4px 0;
  padding-left: 0;
  list-style: none;
  display: grid;
  gap: 6px;
}
.attachments a {
  color: var(--color-primary);
  text-decoration: none;
  font-size: 0.9rem;
}
.attachments a:hover {
  text-decoration: underline;
}
.warn {
  color: #b45309;
  margin: 0;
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
