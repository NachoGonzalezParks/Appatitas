import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  push: vi.fn(), replace: vi.fn(),
  getMyProvider: vi.fn(), registerProvider: vi.fn(), ensureProviderRole: vi.fn(),
  getWeek: vi.fn(), saveWeek: vi.fn(),
  uploadGalleryPhoto: vi.fn(), deleteGalleryPhoto: vi.fn(),
  listProviders: vi.fn(), approveProvider: vi.fn(), setVerified: vi.fn(),
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: m.push, replace: m.replace }) }))
vi.mock('@/stores/auth.store', () => ({ hasRole: () => true, setActiveRole: vi.fn() }))
vi.mock('@/bc02-profiles/services/provider.service', () => ({
  PROVIDER_CATEGORIES: ['Peluquería', 'Paseos'],
  getMyProvider: m.getMyProvider,
  registerProvider: m.registerProvider,
  ensureProviderRole: m.ensureProviderRole,
}))
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/bc02-profiles/services/schedule.service', async (orig) => ({
  ...(await orig<object>()), getWeek: m.getWeek, saveWeek: m.saveWeek,
}))
vi.mock('@/bc02-profiles/services/gallery.service', async (orig) => ({
  ...(await orig<object>()),
  uploadGalleryPhoto: m.uploadGalleryPhoto, deleteGalleryPhoto: m.deleteGalleryPhoto,
}))
vi.mock('@/bc01-identity/services/admin-provider.service', () => ({
  listProviders: m.listProviders, approveProvider: m.approveProvider, setVerified: m.setVerified,
}))

import ProviderRegisterPage from '@/bc02-profiles/pages/ProviderRegisterPage.vue'
import MyBusinessPage from '@/bc02-profiles/pages/MyBusinessPage.vue'
import GalleryPage from '@/bc02-profiles/pages/GalleryPage.vue'
import SchedulePage from '@/bc02-profiles/pages/SchedulePage.vue'
import AdminProvidersPage from '@/bc01-identity/pages/AdminProvidersPage.vue'
import LocationPicker from '@/bc04-community/components/LocationPicker.vue'

const opts = {
  global: { stubs: { RouterLink: RouterLinkStub, LocationPicker: true, CoverageMap: true } },
}
const provider = {
  id: 'pr1', business_name: 'Patitas', description: 'Baños', categories: ['Peluquería'],
  radius_km: 5, status: 'pending_approval', verified: false, gallery_urls: [] as string[],
}
const button = (w: ReturnType<typeof mount>, text: string) =>
  w.findAll('button').find((b) => b.text() === text)!

beforeEach(() => vi.resetAllMocks())

describe('ProviderRegisterPage (HU-005)', () => {
  it('exige todos los campos y envía el alta', async () => {
    m.getMyProvider.mockResolvedValueOnce({ data: null, error: null })
    m.registerProvider.mockResolvedValueOnce({ data: provider, error: null })
    const w = mount(ProviderRegisterPage, opts)
    await flushPromises()

    await w.find('input[name="business"]').setValue('Patitas')
    await w.find('textarea').setValue('Baños y corte')
    await w.find('input[name="cuit"]').setValue('20-1-2')
    await w.findAll('input[type="checkbox"]')[0].setValue(true)
    await w.findAll('input[type="checkbox"]')[1].setValue(true)
    expect(w.find('button[type="submit"]').attributes('disabled')).toBeDefined() // falta ubicación

    const location = { lat: -31.4, lng: -64.1, address: null, neighborhood: 'Centro' }
    w.findComponent(LocationPicker).vm.$emit('update:location', location)
    await flushPromises()
    await w.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(m.registerProvider.mock.calls[0][0]).toMatchObject({
      businessName: 'Patitas', categories: ['Peluquería', 'Paseos'], radiusKm: 5, location,
    })
    expect(m.push).toHaveBeenCalledWith({ name: 'my-business' })
  })

  it('no permite una segunda alta', async () => {
    m.getMyProvider.mockResolvedValueOnce({ data: provider, error: null })
    mount(ProviderRegisterPage, opts)
    await flushPromises()
    expect(m.replace).toHaveBeenCalledWith({ name: 'my-business' })
  })
})

it('MyBusinessPage avisa que está pendiente de aprobación (RN-002)', async () => {
  m.getMyProvider.mockResolvedValueOnce({ data: provider, error: null })
  const w = mount(MyBusinessPage, opts)
  await flushPromises()
  expect(w.text()).toContain('Pendiente de aprobación')
})

it('GalleryPage no ofrece subir más con 6 fotos', async () => {
  const gallery_urls = ['1', '2', '3', '4', '5', '6']
  m.getMyProvider.mockResolvedValueOnce({ data: { ...provider, gallery_urls }, error: null })
  m.deleteGalleryPhoto.mockResolvedValueOnce({ urls: gallery_urls.slice(1), error: null })
  const w = mount(GalleryPage, opts)
  await flushPromises()
  expect(w.find('input[type="file"]').exists()).toBe(false)

  await button(w, 'Eliminar').trigger('click')
  await flushPromises()
  expect(m.deleteGalleryPhoto).toHaveBeenCalledWith('pr1', '1')
  expect(w.find('input[type="file"]').exists()).toBe(true)
})

it('SchedulePage abre un día, agrega una franja y guarda', async () => {
  m.getMyProvider.mockResolvedValueOnce({ data: provider, error: null })
  m.getWeek.mockResolvedValueOnce({
    data: Array.from({ length: 7 }, (_, day) => ({ day, isClosed: true, blocks: [] })),
    error: null,
  })
  m.saveWeek.mockResolvedValueOnce({ error: null })
  const w = mount(SchedulePage, opts)
  await flushPromises()

  await w.findAll('input[type="checkbox"]')[0].trigger('change') // lunes
  expect(w.text()).toContain('Marcá horarios o cerrá: Lunes')

  await w.find('button.add').trigger('click')
  expect(w.text()).toContain('09:00–18:00')
  await w.find('form').trigger('submit.prevent')
  await flushPromises()

  const monday = m.saveWeek.mock.calls[0][1].find((d: { day: number }) => d.day === 1)
  expect(monday.isClosed).toBe(false)
  expect(monday.blocks).toHaveLength(18)
  expect(w.text()).toContain('Horarios guardados')
})

it('AdminProvidersPage aprueba y vuelve a cargar los pendientes (HU-020)', async () => {
  const row = { ...provider, cuit_dni: '20', created_at: '2026-12-28T12:00:00Z', locations: null }
  m.listProviders
    .mockResolvedValueOnce({ data: [row], error: null })
    .mockResolvedValueOnce({ data: [], error: null })
  m.approveProvider.mockResolvedValueOnce({ error: null })
  const w = mount(AdminProvidersPage, opts)
  await flushPromises()
  await button(w, 'Aprobar').trigger('click')
  await flushPromises()
  expect(m.approveProvider).toHaveBeenCalledWith('pr1')
  expect(w.text()).toContain('No hay proveedores')
})
