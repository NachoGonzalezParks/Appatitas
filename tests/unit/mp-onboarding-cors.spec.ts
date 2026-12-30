import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Ejecuta el handler real de la Edge Function con Deno y Supabase simulados.
const { getUser, from } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }))

vi.mock('https://esm.sh/@supabase/supabase-js@2', () => ({
  createClient: () => ({ auth: { getUser }, from }),
}))

const URL_FN = 'https://example.test/functions/v1/mp-provider-onboarding'
let handler: (req: Request) => Promise<Response>

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    env: { get: (name: string) => (name === 'FRONTEND_URL' ? 'https://app.test' : `test-${name}`) },
    serve: (fn: typeof handler) => {
      handler = fn
    },
  })
  await import('../../supabase/functions/mp-provider-onboarding/index.ts')
})

beforeEach(() => {
  getUser.mockReset()
  from.mockReset()
})

describe('mp-provider-onboarding · CORS', () => {
  it('responde la consulta previa sin pedir sesión ni tocar la base', async () => {
    const res = await handler(new Request(URL_FN, { method: 'OPTIONS' }))

    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('POST')
    const allowed = res.headers.get('Access-Control-Allow-Headers')
    for (const h of ['authorization', 'apikey', 'x-client-info', 'content-type']) {
      expect(allowed).toContain(h)
    }
    expect(getUser).not.toHaveBeenCalled()
    expect(from).not.toHaveBeenCalled()
  })

  it('sigue rechazando sin sesión, con un error que el navegador puede leer', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const res = await handler(new Request(URL_FN, { method: 'POST' }))

    expect(res.status).toBe(401)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(from).not.toHaveBeenCalled()
  })

  it('devuelve la URL de autorización con CORS al proveedor logueado', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    from.mockReturnValue({
      select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'p1' } }) }) }),
      insert: async () => ({ error: null }),
      update: () => ({ eq: async () => ({ error: null }) }),
    })
    const res = await handler(new Request(URL_FN, { method: 'POST' }))

    expect(res.status).toBe(200)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect((await res.json()).authorization_url).toContain('https://auth.mercadopago.com/authorization')
  })

  it('el callback de Mercado Pago sigue redirigiendo al front', async () => {
    const res = await handler(new Request(`${URL_FN}?code=abc`))

    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe('https://app.test/proveedor/onboarding?mp=error')
  })
})
