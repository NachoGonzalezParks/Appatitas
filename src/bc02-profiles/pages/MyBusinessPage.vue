<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyProvider, type Provider } from '../services/provider.service'

// HU-005 — Panel del Proveedor: estado de aprobación (RN-002) y accesos de HU-006.
const router = useRouter()
const provider = ref<Provider | null>(null)
const error = ref(false)

onMounted(async () => {
  const { data, error: err } = await getMyProvider()
  if (err) {
    error.value = true
    return
  }
  if (!data) {
    await router.replace({ name: 'provider-register' })
    return
  }
  provider.value = data
})
</script>

<template>
  <section class="page">
    <RouterLink class="back" :to="{ name: 'home' }">← Inicio</RouterLink>
    <p v-if="error" class="err" role="alert">No se pudo cargar tu negocio.</p>
    <p v-else-if="!provider" class="muted">Cargando…</p>

    <template v-else>
      <h1>{{ provider.business_name }}</h1>
      <p v-if="provider.status === 'active'" class="notice active">
        Tu negocio está aprobado.<template v-if="provider.verified"> Tenés el sello Verificado.</template>
      </p>
      <p v-else class="notice">
        Pendiente de aprobación. Todavía no aparecés en las búsquedas; mientras tanto podés
        completar tu galería y tus horarios.
      </p>

      <p>{{ provider.categories.join(' · ') }}</p>
      <p class="muted">{{ provider.description }}</p>
      <p class="muted">Cobertura: {{ provider.radius_km }} km</p>

      <nav class="links">
        <RouterLink class="card" :to="{ name: 'provider-gallery' }">
          📷 Galería ({{ provider.gallery_urls.length }})
        </RouterLink>
        <RouterLink class="card" :to="{ name: 'provider-schedule' }">🕘 Horarios</RouterLink>
      </nav>
    </template>
  </section>
</template>

<style scoped src="../styles/provider.css"></style>
<style scoped>
.links {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.links .card {
  color: var(--color-text);
  text-decoration: none;
}
</style>
