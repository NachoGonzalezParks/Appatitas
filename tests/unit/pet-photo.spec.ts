import { beforeEach, describe, expect, it, vi } from 'vitest'

const { upload, createSignedUrls, single } = vi.hoisted(() => ({
  upload: vi.fn(),
  createSignedUrls: vi.fn(),
  single: vi.fn(),
}))
vi.mock('@/stores/auth.store', () => ({ authStore: { user: { id: 'u1' } } }))
vi.mock('@/lib/supabase', () => {
  const query: Record<string, unknown> = { single }
  for (const m of ['insert', 'update', 'select', 'eq']) query[m] = () => query
  return {
    supabase: {
      from: () => query,
      storage: {
        from: () => ({
          upload,
          createSignedUrls,
          getPublicUrl: (path: string) => ({
            data: { publicUrl: `https://x.co/storage/v1/object/public/pets/${path}` },
          }),
        }),
      },
    },
  }
})

import { signPetPhotos, uploadPetPhoto } from '@/bc02-profiles/services/pet-photo.service'
import { createPet } from '@/bc02-profiles/services/pet.service'

const file = new File(['x'], 'foto.PNG', { type: 'image/png' })
const input = {
  name: 'Baco', species: 'perro', breed: 'Mestizo', birth_date: '2020-01-01',
  sex: 'macho', weight_kg: 10, color_marks: null, microchip_id: null,
}

describe('fotos de mascota', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sube dentro de la carpeta del usuario, como exige la policy de Storage', async () => {
    upload.mockResolvedValueOnce({ error: null })
    await uploadPetPhoto('p1', file)
    expect(upload.mock.calls[0][0]).toBe('u1/p1/photo.png')
  })

  it('firma la foto guardada y deja null si no se puede firmar', async () => {
    const base = 'https://x.co/storage/v1/object/public/pets'
    createSignedUrls.mockResolvedValueOnce({
      data: [
        { path: 'u1/p1/photo.png', signedUrl: 'https://firmada', error: null },
        { path: 'p2/photo.png', signedUrl: null, error: 'not found' },
      ],
    })
    const pets = await signPetPhotos([
      { photo_url: `${base}/u1/p1/photo.png?v=1` },
      { photo_url: `${base}/p2/photo.png?v=1` },
      { photo_url: null },
    ])
    expect(pets.map((p) => p.photo_url)).toEqual(['https://firmada', null, null])
  })

  it('avisa si la mascota se creó pero la foto falló', async () => {
    single.mockResolvedValueOnce({ data: { id: 'p1' }, error: null })
    upload.mockResolvedValueOnce({ error: new Error('RLS') })
    const res = await createPet(input, file)
    expect(res.data?.id).toBe('p1')
    expect(res.error).toBeNull()
    expect(res.photoError?.message).toBe('RLS')
  })
})
