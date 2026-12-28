import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { publicRoutes } from './public-routes'
import { authGuard } from './guards'

// Rutas privadas — requieren sesión (guard real en Sprint 1).
// En Sprint 0 solo dejamos cableada la estructura; las páginas se completan
// en sus sprints correspondientes.
const privateRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/shared/pages/HomePage.vue'),
    meta: { public: false },
  },
  {
    path: '/perfil',
    name: 'tutor-profile',
    component: () => import('@/bc02-profiles/pages/TutorProfilePage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas',
    name: 'pets',
    component: () => import('@/bc02-profiles/pages/PetListPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/nueva',
    name: 'pet-new',
    component: () => import('@/bc02-profiles/pages/PetFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:id/editar',
    name: 'pet-edit',
    component: () => import('@/bc02-profiles/pages/PetFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:petId/salud',
    name: 'health-list',
    component: () => import('@/bc03-health/pages/PetHealthPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:petId/salud/vacunas/nueva',
    name: 'vaccination-new',
    component: () => import('@/bc03-health/pages/VaccinationFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:petId/salud/vacunas/:recordId/editar',
    name: 'vaccination-edit',
    component: () => import('@/bc03-health/pages/VaccinationFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:petId/salud/desparasitaciones/nueva',
    name: 'deworming-new',
    component: () => import('@/bc03-health/pages/DewormingFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:petId/salud/desparasitaciones/:recordId/editar',
    name: 'deworming-edit',
    component: () => import('@/bc03-health/pages/DewormingFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:petId/salud/consultas/nueva',
    name: 'clinical-new',
    component: () => import('@/bc03-health/pages/ClinicalVisitFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mascotas/:petId/salud/consultas/:recordId/editar',
    name: 'clinical-edit',
    component: () => import('@/bc03-health/pages/ClinicalVisitFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/alertas',
    name: 'alerts-settings',
    component: () => import('@/bc03-health/pages/AlertsSettingsPage.vue'),
    meta: { public: false },
  },
  {
    path: '/reportar-perdida',
    name: 'lost-report-new',
    component: () => import('@/bc04-community/pages/LostPetFormPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mi-negocio',
    name: 'my-business',
    component: () => import('@/bc02-profiles/pages/MyBusinessPage.vue'),
    meta: { public: false },
  },
  {
    path: '/mi-negocio/registro',
    name: 'provider-register',
    component: () => import('@/bc02-profiles/pages/ProviderRegisterPage.vue'),
    meta: { public: false },
  },
  {
    path: '/galeria',
    name: 'provider-gallery',
    component: () => import('@/bc02-profiles/pages/GalleryPage.vue'),
    meta: { public: false, role: 'provider' },
  },
  {
    path: '/horarios',
    name: 'provider-schedule',
    component: () => import('@/bc02-profiles/pages/SchedulePage.vue'),
    meta: { public: false, role: 'provider' },
  },
  {
    path: '/admin/proveedores',
    name: 'admin-providers',
    component: () => import('@/bc01-identity/pages/AdminProvidersPage.vue'),
    meta: { public: false, role: 'admin' },
  },
  {
    path: '/acceso-denegado',
    name: 'access-denied',
    component: () => import('@/bc01-identity/pages/AccessDeniedPage.vue'),
    meta: { public: false },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/bc01-identity/pages/LoginPage.vue'),
    meta: { public: true },
  },
  {
    path: '/registro',
    name: 'register',
    component: () => import('@/bc01-identity/pages/RegisterPage.vue'),
    meta: { public: true },
  },
  {
    path: '/verificar-email',
    name: 'email-verify',
    component: () => import('@/bc01-identity/pages/EmailVerifyPage.vue'),
    meta: { public: true },
  },
]

const routes: RouteRecordRaw[] = [
  ...publicRoutes,
  ...privateRoutes,
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/shared/pages/NotFoundPage.vue'),
    meta: { public: true },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(authGuard)
