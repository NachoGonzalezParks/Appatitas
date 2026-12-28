<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyProvider } from '../services/provider.service'
import {
  ALL_BLOCKS,
  blocksBetween,
  getWeek,
  saveWeek,
  summarize,
  type DaySchedule,
  type ScheduleBlock,
} from '../services/schedule.service'

// HU-006 — Horarios semanales en bloques de 30 minutos (RN-018).
const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] // lunes a domingo, como pide el SDD

const router = useRouter()
const providerId = ref<string | null>(null)
const week = ref<DaySchedule[]>([])
const openDay = ref<number | null>(null)
const range = reactive({ from: '09:00', to: '18:00' })
const saving = ref(false)
const saved = ref(false)
const error = ref<string | null>(null)

const days = computed(() => DAY_ORDER.map((d) => week.value[d]).filter(Boolean))
const incomplete = computed(() => days.value.filter((d) => !d.isClosed && d.blocks.length === 0))

onMounted(async () => {
  const { data, error: err } = await getMyProvider()
  if (!err && !data) {
    await router.replace({ name: 'provider-register' })
    return
  }
  const res = data ? await getWeek(data.id) : null
  if (!data || !res?.data) {
    error.value = 'No se pudieron cargar los horarios.'
    return
  }
  providerId.value = data.id
  week.value = res.data
})

function onToggleClosed(day: DaySchedule) {
  saved.value = false
  day.isClosed = !day.isClosed
  openDay.value = day.isClosed ? null : day.day
}

function hasBlock(day: DaySchedule, block: ScheduleBlock): boolean {
  return day.blocks.some((b) => b.start === block.start)
}

function setBlocks(day: DaySchedule, starts: Set<string>) {
  saved.value = false
  day.blocks = ALL_BLOCKS.filter((b) => starts.has(b.start))
}

function onToggleBlock(day: DaySchedule, block: ScheduleBlock) {
  const starts = new Set(day.blocks.map((b) => b.start))
  if (!starts.delete(block.start)) starts.add(block.start)
  setBlocks(day, starts)
}

function onAddRange(day: DaySchedule) {
  const added = blocksBetween(range.from, range.to)
  setBlocks(day, new Set([...day.blocks, ...added].map((b) => b.start)))
}

async function onSave() {
  if (!providerId.value || incomplete.value.length > 0) return
  saving.value = true
  error.value = null
  const { error: err } = await saveWeek(providerId.value, week.value)
  saving.value = false
  saved.value = !err
  if (err) error.value = 'No se pudieron guardar los horarios. Intentá de nuevo.'
}
</script>

<template>
  <section class="page">
    <RouterLink class="back" :to="{ name: 'my-business' }">← Mi negocio</RouterLink>
    <h1>Horarios</h1>
    <p v-if="!providerId && !error" class="muted">Cargando…</p>

    <form v-if="providerId" class="form" @submit.prevent="onSave">
      <article v-for="day in days" :key="day.day" class="card">
        <div class="head">
          <strong>{{ DAY_NAMES[day.day] }}</strong>
          <label class="check">
            <input type="checkbox" :checked="day.isClosed" @change="onToggleClosed(day)" /> Cerrado
          </label>
        </div>

        <template v-if="!day.isClosed">
          <p class="muted">{{ summarize(day.blocks) || 'Sin horarios marcados' }}</p>
          <button
            type="button"
            class="secondary"
            :aria-expanded="openDay === day.day"
            @click="openDay = openDay === day.day ? null : day.day"
          >
            {{ openDay === day.day ? 'Ocultar' : 'Editar horarios' }}
          </button>

          <div v-if="openDay === day.day" class="editor">
            <div class="range">
              <label>
                De
                <select v-model="range.from">
                  <option v-for="b in ALL_BLOCKS" :key="b.start">{{ b.start }}</option>
                </select>
              </label>
              <label>
                a
                <select v-model="range.to">
                  <option v-for="b in ALL_BLOCKS" :key="b.end">{{ b.end }}</option>
                </select>
              </label>
              <button
                type="button"
                class="secondary add"
                :disabled="range.from >= range.to"
                @click="onAddRange(day)"
              >
                Agregar franja
              </button>
              <button type="button" class="secondary" @click="setBlocks(day, new Set())">Limpiar</button>
            </div>
            <div class="blocks">
              <button
                v-for="b in ALL_BLOCKS"
                :key="b.start"
                type="button"
                class="block"
                :class="{ on: hasBlock(day, b) }"
                :aria-pressed="hasBlock(day, b)"
                @click="onToggleBlock(day, b)"
              >
                {{ b.start }}
              </button>
            </div>
          </div>
        </template>
      </article>

      <p v-if="incomplete.length" class="err">
        Marcá horarios o cerrá: {{ incomplete.map((d) => DAY_NAMES[d.day]).join(', ') }}.
      </p>
      <p v-if="saved" class="ok" role="status">Horarios guardados.</p>
      <button type="submit" class="primary" :disabled="saving || incomplete.length > 0">
        {{ saving ? 'Guardando…' : 'Guardar horarios' }}
      </button>
    </form>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped src="../styles/provider.css"></style>
<style scoped>
.head,
.range {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.head {
  justify-content: space-between;
}
.editor {
  display: grid;
  gap: 12px;
  margin-top: 12px;
}
.blocks {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  gap: 6px;
}
.block {
  padding: 8px 0;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-bg);
  color: var(--color-text);
  cursor: pointer;
}
.block.on {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}
</style>
