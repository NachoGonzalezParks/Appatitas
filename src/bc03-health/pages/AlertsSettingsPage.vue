<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import {
  getAlertPreferences,
  saveAlertPreferences,
  DEFAULT_PREFERENCES,
  type AlertPreferences,
} from '@/bc03-health/services/alerts.service'

// HU-009 — Panel de configuración de alertas de salud (GAP-010).
const prefs = reactive<AlertPreferences>({ ...DEFAULT_PREFERENCES })
const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const savedOk = ref(false)

onMounted(async () => {
  const { data, error: err } = await getAlertPreferences()
  if (err) error.value = 'No pudimos cargar tus preferencias.'
  else Object.assign(prefs, data)
  loading.value = false
})

async function onSave() {
  saving.value = true
  error.value = null
  savedOk.value = false

  const { error: err } = await saveAlertPreferences({ ...prefs })

  saving.value = false
  if (err) {
    error.value = 'No se pudieron guardar las preferencias. Intentá de nuevo.'
    return
  }
  savedOk.value = true
}
</script>

<template>
  <section class="alerts">
    <RouterLink class="back" :to="{ name: 'home' }">← Inicio</RouterLink>
    <h1>Alertas de salud</h1>
    <p class="muted intro">
      Elegí sobre qué recordatorios querés recibir avisos por email y notificación.
      Te avisamos 30 días, 7 días y el día del vencimiento.
    </p>

    <p v-if="loading" class="muted">Cargando…</p>

    <form v-else class="form" @submit.prevent="onSave">
      <label class="toggle">
        <span>
          <strong>Vacunas</strong>
          <small class="muted">Recordatorios de próximas dosis.</small>
        </span>
        <input v-model="prefs.vaccination" type="checkbox" />
      </label>

      <label class="toggle">
        <span>
          <strong>Desparasitaciones</strong>
          <small class="muted">Recordatorios según la frecuencia elegida.</small>
        </span>
        <input v-model="prefs.deworming" type="checkbox" />
      </label>

      <p v-if="error" class="err" role="alert">{{ error }}</p>
      <p v-if="savedOk" class="ok" role="status">Preferencias guardadas ✓</p>

      <button type="submit" class="save" :disabled="saving">
        {{ saving ? 'Guardando…' : 'Guardar' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.alerts {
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
.intro {
  margin-top: 0;
}
.form {
  display: grid;
  gap: 12px;
}
.toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
.toggle span {
  display: grid;
  gap: 2px;
}
.toggle input {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}
.err {
  color: #dc2626;
  margin: 0;
}
.ok {
  color: #16a34a;
  margin: 0;
}
.save {
  padding: 11px 14px;
  border: none;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
}
.save:disabled {
  opacity: 0.6;
}
</style>
