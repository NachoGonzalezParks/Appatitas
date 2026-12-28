<script setup lang="ts">
import { useRouter } from 'vue-router'
import { authStore, hasRole, setActiveRole, type AppRole } from '@/stores/auth.store'
import { logout } from '@/bc01-identity/services/auth.service'

// Home / dashboard del usuario autenticado. Se enriquece en HU-002 (perfil) y
// HU-003 (mascotas). En HU-001 solo confirma sesión + salida.
const router = useRouter()

const ROLE_LABEL: Record<string, string> = {
  tutor: 'Dueño de mascota',
  provider: 'Proveedor',
  admin: 'Admin',
}

async function onLogout() {
  await logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <section class="home">
    <h1>Hola 👋</h1>
    <p v-if="authStore.user" class="muted">
      {{ authStore.user.email }}
    </p>

    <!-- Selector de rol activo para cuentas con varios roles (RFC-002). -->
    <div v-if="authStore.roles.length > 1" class="roles" role="group" aria-label="Rol activo">
      <button
        v-for="r in authStore.roles"
        :key="r"
        type="button"
        class="role"
        :aria-pressed="r === authStore.activeRole"
        @click="setActiveRole(r as AppRole)"
      >
        {{ ROLE_LABEL[r] ?? r }}
      </button>
    </div>

    <nav v-if="authStore.activeRole === 'admin'" class="tiles">
      <RouterLink class="tile" to="/admin/proveedores">✅ Aprobar proveedores</RouterLink>
    </nav>

    <nav v-else-if="authStore.activeRole === 'provider'" class="tiles">
      <RouterLink class="tile" to="/mi-negocio">🧰 Mi negocio</RouterLink>
      <RouterLink class="tile" to="/galeria">📷 Galería</RouterLink>
      <RouterLink class="tile" to="/horarios">🕘 Horarios</RouterLink>
    </nav>

    <nav v-else class="tiles">
      <RouterLink class="tile" to="/perfil">👤 Mi perfil</RouterLink>
      <RouterLink class="tile" to="/mascotas">🐾 Mis mascotas</RouterLink>
      <RouterLink class="tile" to="/alertas">🔔 Alertas de salud</RouterLink>
      <RouterLink class="tile" to="/mapa">🗺️ Mapa comunitario</RouterLink>
      <RouterLink class="tile" to="/reportar-perdida">📣 Reportar perdida</RouterLink>
      <RouterLink class="tile" to="/encontrada">🐕 Reportar encontrada</RouterLink>
      <RouterLink v-if="!hasRole('provider')" class="tile" to="/mi-negocio/registro">
        🧰 Ofrecer mis servicios
      </RouterLink>
    </nav>

    <button type="button" class="logout" @click="onLogout">Cerrar sesión</button>
  </section>
</template>

<style scoped>
.home {
  max-width: 520px;
  margin: 0 auto;
}
.muted {
  color: var(--color-muted);
}
.roles {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.role {
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-bg);
  color: var(--color-text);
  cursor: pointer;
}
.role[aria-pressed='true'] {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.tiles {
  display: grid;
  gap: 10px;
  grid-template-columns: 1fr 1fr;
  margin: 20px 0;
}
.tile {
  display: block;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  text-decoration: none;
  color: var(--color-text);
}
.tile:hover {
  border-color: var(--color-primary);
}
.logout {
  padding: 9px 14px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-bg);
  cursor: pointer;
}
</style>
