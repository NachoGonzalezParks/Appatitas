<script setup lang="ts">
import { ref, onMounted } from 'vue'
import {
  createPassportShare,
  getActiveShares,
  deletePassportShare,
  type PassportShare,
} from '@/bc03-health/services/passport.service'

// HU-011 — Generar y gestionar enlaces de pasaporte compartido (lado tutor).
const props = defineProps<{ petId: string }>()

const shares = ref<PassportShare[]>([])
const duration = ref<1 | 2 | 3 | 4 | 5 | 6 | 7>(7)
const loading = ref(true)
const creating = ref(false)
const error = ref<string | null>(null)
const copiedId = ref<string | null>(null)
const open = ref(false)

function shareUrl(hash: string): string {
  return `${window.location.origin}/passport/${hash}`
}

function formatExpiry(iso: string): string {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

async function load() {
  loading.value = true
  const { data } = await getActiveShares(props.petId)
  shares.value = data
  loading.value = false
}

async function onCreate() {
  creating.value = true
  error.value = null
  const { data, error: err } = await createPassportShare(props.petId, duration.value)
  creating.value = false
  if (err || !data) {
    error.value = 'No se pudo generar el enlace. Intentá de nuevo.'
    return
  }
  shares.value = [data, ...shares.value]
}

async function onCopy(hash: string, id: string) {
  try {
    await navigator.clipboard.writeText(shareUrl(hash))
    copiedId.value = id
    setTimeout(() => (copiedId.value = null), 1500)
  } catch {
    error.value = 'No se pudo copiar. Copialo manualmente.'
  }
}

async function onRevoke(id: string) {
  const { error: err } = await deletePassportShare(id)
  if (err) {
    error.value = 'No se pudo revocar el enlace.'
    return
  }
  shares.value = shares.value.filter((s) => s.id !== id)
}

onMounted(() => {
  if (open.value) load()
})

function toggle() {
  open.value = !open.value
  if (open.value && loading.value) load()
}
</script>

<template>
  <section class="share">
    <button type="button" class="toggle" @click="toggle">
      🔗 Compartir pasaporte <span class="chev">{{ open ? '▲' : '▼' }}</span>
    </button>

    <div v-if="open" class="panel">
      <p class="hint">
        Generá un enlace de solo lectura con la salud de tu mascota. Expira solo (máx. 7 días).
      </p>

      <div class="create">
        <label>
          Duración
          <select v-model.number="duration">
            <option v-for="d in [1, 2, 3, 4, 5, 6, 7]" :key="d" :value="d">
              {{ d }} día{{ d === 1 ? '' : 's' }}
            </option>
          </select>
        </label>
        <button type="button" class="gen" :disabled="creating" @click="onCreate">
          {{ creating ? 'Generando…' : 'Generar enlace' }}
        </button>
      </div>

      <p v-if="error" class="err" role="alert">{{ error }}</p>

      <p v-if="loading" class="muted">Cargando…</p>
      <p v-else-if="shares.length === 0" class="muted">No hay enlaces activos.</p>

      <ul v-else class="links">
        <li v-for="s in shares" :key="s.id">
          <input class="url" :value="shareUrl(s.hash)" readonly @focus="(e) => (e.target as HTMLInputElement).select()" />
          <div class="row">
            <span class="exp">Vence {{ formatExpiry(s.expires_at) }}</span>
            <button type="button" class="link" @click="onCopy(s.hash, s.id)">
              {{ copiedId === s.id ? '¡Copiado!' : 'Copiar' }}
            </button>
            <button type="button" class="link danger" @click="onRevoke(s.id)">Revocar</button>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.share {
  margin: 12px 0;
}
.toggle {
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-bg);
  cursor: pointer;
  font-weight: 600;
}
.chev {
  float: right;
  color: var(--color-muted);
}
.panel {
  margin-top: 8px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}
.hint {
  margin: 0 0 12px;
  color: var(--color-muted);
  font-size: 0.9rem;
}
.create {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  flex-wrap: wrap;
}
.create label {
  display: grid;
  gap: 4px;
  font-size: 0.85rem;
}
.create select {
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
}
.gen {
  padding: 9px 14px;
  border: none;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.gen:disabled {
  opacity: 0.6;
}
.links {
  list-style: none;
  padding: 0;
  margin: 14px 0 0;
  display: grid;
  gap: 12px;
}
.url {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-family: monospace;
  font-size: 0.8rem;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
}
.exp {
  flex: 1;
  color: var(--color-muted);
  font-size: 0.8rem;
}
.link {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  color: var(--color-primary);
  font-size: 0.85rem;
}
.link.danger {
  color: #dc2626;
}
.err {
  color: #dc2626;
}
.muted {
  color: var(--color-muted);
}
</style>
