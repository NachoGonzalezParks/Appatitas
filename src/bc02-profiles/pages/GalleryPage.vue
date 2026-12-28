<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyProvider } from '../services/provider.service'
import {
  deleteGalleryPhoto,
  GALLERY_TYPES,
  MAX_GALLERY_PHOTOS,
  uploadGalleryPhoto,
} from '../services/gallery.service'

// HU-006 — Galería comercial, hasta 6 fotos (RN-017).
const router = useRouter()
const providerId = ref<string | null>(null)
const urls = ref<string[]>([])
const busy = ref(false)
const error = ref<string | null>(null)
const full = computed(() => urls.value.length >= MAX_GALLERY_PHOTOS)

onMounted(async () => {
  const { data, error: err } = await getMyProvider()
  if (err) error.value = 'No se pudo cargar la galería.'
  else if (!data) await router.replace({ name: 'provider-register' })
  else {
    providerId.value = data.id
    urls.value = data.gallery_urls
  }
})

async function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = '' // permite volver a elegir el mismo archivo
  if (!providerId.value || files.length === 0) return
  error.value = null

  const free = MAX_GALLERY_PHOTOS - urls.value.length
  if (files.length > free) {
    error.value = `Podés tener hasta ${MAX_GALLERY_PHOTOS} fotos: te queda lugar para ${free}.`
    return
  }

  busy.value = true
  for (const file of files) {
    const res = await uploadGalleryPhoto(providerId.value, file)
    if (res.error || !res.urls) {
      error.value = `No se pudo subir ${file.name}. ${res.error?.message ?? ''}`
      break
    }
    urls.value = res.urls
  }
  busy.value = false
}

async function onDelete(url: string) {
  if (!providerId.value) return
  busy.value = true
  error.value = null
  const res = await deleteGalleryPhoto(providerId.value, url)
  busy.value = false
  if (res.error || !res.urls) error.value = 'No se pudo eliminar la foto.'
  else urls.value = res.urls
}
</script>

<template>
  <section class="page">
    <RouterLink class="back" :to="{ name: 'my-business' }">← Mi negocio</RouterLink>
    <h1>Galería</h1>
    <p class="muted">{{ urls.length }} de {{ MAX_GALLERY_PHOTOS }} fotos</p>

    <template v-if="providerId">
      <label v-if="!full" class="field">
        <span>Agregar fotos (JPG, PNG o WEBP)</span>
        <input
          type="file"
          multiple
          :accept="Object.keys(GALLERY_TYPES).join(',')"
          :disabled="busy"
          @change="onPick"
        />
      </label>
      <p v-else class="muted">Llegaste al máximo. Eliminá una foto para subir otra.</p>
      <p v-if="busy" class="muted">Guardando…</p>

      <ul class="grid">
        <li v-for="(url, i) in urls" :key="url">
          <img :src="url" :alt="`Foto ${i + 1} de tu negocio`" />
          <button type="button" class="secondary" :disabled="busy" @click="onDelete(url)">
            Eliminar
          </button>
        </li>
      </ul>
    </template>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped src="../styles/provider.css"></style>
<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
  margin: 16px 0;
  padding: 0;
  list-style: none;
}
.grid li {
  display: grid;
  gap: 6px;
}
.grid img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 10px;
}
</style>
