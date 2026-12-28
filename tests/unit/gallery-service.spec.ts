import { beforeEach, describe, expect, it, vi } from 'vitest'

const { single, update, upload, remove } = vi.hoisted(() => ({
  single: vi.fn(), update: vi.fn(), upload: vi.fn(), remove: vi.fn(),
}))
vi.mock('@/lib/supabase', () => {
  const q: Record<string, unknown> = { single }
  for (const m of ['select', 'eq']) q[m] = () => q
  q.update = (v: unknown) => { update(v); return q }
  return {
    supabase: {
      from: () => q,
      storage: {
        from: () => ({
          upload,
          remove,
          getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x/public/providers/${p}` } }),
        }),
      },
    },
  }
})

import { deleteGalleryPhoto, uploadGalleryPhoto } from '@/bc02-profiles/services/gallery.service'

const jpg = new File(['x'], 'a.jpg', { type: 'image/jpeg' })

describe('gallery.service (RN-017)', () => {
  beforeEach(() => vi.resetAllMocks())

  it('rechaza la séptima foto sin subirla', async () => {
    single.mockResolvedValueOnce({ data: { gallery_urls: Array(6).fill('u') }, error: null })
    const res = await uploadGalleryPhoto('pr1', jpg)
    expect(res.error?.message).toContain('hasta 6')
    expect(upload).not.toHaveBeenCalled()
  })

  it('rechaza formatos no admitidos', async () => {
    const res = await uploadGalleryPhoto('pr1', new File(['x'], 'a.svg', { type: 'image/svg+xml' }))
    expect(res.error).toBeTruthy()
    expect(upload).not.toHaveBeenCalled()
  })

  it('borra el archivo subido si no se pudo guardar la URL', async () => {
    single
      .mockResolvedValueOnce({ data: { gallery_urls: [] }, error: null })
      .mockResolvedValueOnce({ data: null, error: new Error('db') })
    upload.mockResolvedValueOnce({ error: null })
    const res = await uploadGalleryPhoto('pr1', jpg)
    expect(res.error?.message).toBe('db')
    expect(remove).toHaveBeenCalledWith([upload.mock.calls[0][0]])
  })

  it('elimina la foto de la base y de Storage', async () => {
    const url = 'https://x/public/providers/pr1/gallery/a.jpg'
    single
      .mockResolvedValueOnce({ data: { gallery_urls: [url, 'otra'] }, error: null })
      .mockResolvedValueOnce({ data: { gallery_urls: ['otra'] }, error: null })
    const res = await deleteGalleryPhoto('pr1', url)
    expect(update.mock.calls[0][0].gallery_urls).toEqual(['otra'])
    expect(remove).toHaveBeenCalledWith(['pr1/gallery/a.jpg'])
    expect(res.urls).toEqual(['otra'])
  })
})
