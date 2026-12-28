# Despliegue: front en Cloudflare y organización de Supabase

**Responsable:** dev3 (Integraciones)
**Decisiones:** RFC-005 · ADR-008
**Estado:** pendiente de ejecutar. Todavía no hay cuenta de Cloudflare ni URL pública.

> Los pasos del front salen de la documentación de Cloudflare consultada el 2026-12-28. No se probaron contra un despliegue real.

---

## 1. Front en Cloudflare Workers

### Configuración inicial (una vez por entorno)

1. Crear la cuenta de Cloudflare. **[IA]** Conviene usar un mail del proyecto e invitar al equipo.
2. Crear un Worker y conectarlo al repositorio. El nombre tiene que coincidir con `name` en `wrangler.jsonc`.
3. En **Settings > Build**, configurar:

| Campo | Valor |
|---|---|
| Rama de producción del Worker | `master` (en staging) |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

4. En **Build variables and secrets**, cargar las variables públicas:

| Variable | Valor |
|---|---|
| `VITE_SUPABASE_URL` | La del proyecto de Supabase de ese entorno |
| `VITE_SUPABASE_ANON_KEY` | La del proyecto de Supabase de ese entorno |
| `VITE_VAPID_PUBLIC_KEY` | La clave pública de ese entorno |
| `VITE_ENABLE_FACEBOOK` | Según el estado del trámite con Meta |

> **Nunca** cargar en Cloudflare `service_role`, la clave VAPID privada ni las de Resend o Mercado Pago. Son secretos de las Edge Functions. Todo lo que empieza con `VITE_` queda visible en el navegador.

Las variables `VITE_*` se fijan al compilar: si cambia una, hay que volver a compilar.

### Entorno de producción

Va en otro Worker, conectado a otro proyecto de Supabase. Falta definir cómo se pasa de staging a producción (una rama propia o una publicación manual). Hay que resolverlo antes del lanzamiento.

### Vistas previas por rama

Se activan en **Settings > Build > Branch control**, con **Enable Preview Builds**. Cada push a otra rama genera una vista previa. Para probar el login ahí, su URL tiene que estar permitida en Supabase Auth.

### Al tener la URL pública

- [ ] **Supabase Auth:** actualizar Site URL y Redirect URLs. Cierra el pendiente de `docs/handoff-dev2-sprint1.md`.
- [ ] **Mercado Pago:** redirect URI de `mp-provider-onboarding` y, en el Sprint 5, las `back_urls` de Checkout Pro.
- [ ] **Google y Facebook:** dominios permitidos.
- [ ] **Edge Functions:** revisar si alguna limita el origen (CORS).

### Comprobación

- [ ] Recargar una ruta interna, por ejemplo `/mascotas`, no da 404.
- [ ] Registro con confirmación por mail, ingreso y salida.
- [ ] Instalación como PWA y avisos push en Android y en iPhone.

---

## 2. Organización de Supabase

El proyecto de Bafri pasa a la organización compartida con PodioGo (RFC-005, decisión 2). El traspaso está pendiente.

**Se conserva:** la URL, las claves y las cadenas de conexión. No hay que cambiar variables de entorno.

**Pasos:**
1. Confirmar que la organización de destino está en el plan Pro.
2. Hacer un respaldo de la base y de los archivos.
3. Quien traspasa tiene que ser Owner en la organización de origen y miembro de la de destino.
4. Traspasar desde **Settings > General > Transfer project**.
5. Invitar a Trini y Nacho a la organización de destino. Quien no esté invitado pierde el acceso.
6. Rehacer los tokens de acceso personal y reconectar GitHub, si corresponde.

**Costo:** los US$ 35 por mes de la RFC-005 cuentan un solo proyecto de Bafri. Al sumar el de producción (`system-architecture.md` §12) serían unos US$ 45, con los mismos precios.

**Pendiente de acordar:** cuándo separar las organizaciones. **[IA]** Propuesta: cuando Bafri tenga figura fiscal propia o socios distintos.
