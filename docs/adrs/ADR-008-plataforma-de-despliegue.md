# ADR-008: Plataforma de despliegue del front (Cloudflare Workers)

**Fecha:** 2026-12-28
**Fuente:** RFC-005 (aprobado)

---

## Status

Aceptado

---

## Context

El corpus no define dónde se publica el front de Bafri. Tampoco hay una URL pública, y varias funciones la necesitan: la confirmación del mail (HU-001, HU-005), los enlaces de los avisos (HU-009) y el regreso desde Mercado Pago (HU-017).

Lo que se publica es una SPA compilada (`dist/`). La lógica de servidor, el cron y los datos siguen en Supabase (ADR-001), así que el hosting sólo sirve archivos estáticos por HTTPS.

Condiciones del proyecto:
- Bafri va a cobrar, así que el plan elegido tiene que admitir uso comercial.
- Son 3 desarrolladores; un precio por puesto se multiplica.
- `vue-router` usa modo *history*: el servidor tiene que devolver `index.html` en toda ruta que no sea un archivo.

---

## Decision

Publicar el front en **Cloudflare Workers con Static Assets**, en el plan gratuito.

| Aspecto | Definición |
|---|---|
| Producto | Workers con Static Assets, no Pages |
| Configuración | `wrangler.jsonc`, versionado en el repo |
| Rutas de la SPA | `not_found_handling: "single-page-application"`, dentro de `assets` |
| Publicación | Automática en staging al mergear a `master`. El paso a producción se define antes del lanzamiento |
| Compilación | `npm run build`, salida en `dist/` |
| Variables | Sólo las públicas: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, `VITE_ENABLE_FACEBOOK` |

Las claves privadas (`service_role`, VAPID privada, Resend, Mercado Pago) no se cargan en Cloudflare: son secretos de las Edge Functions.

**[IA] Entornos:** un Worker para staging y otro para producción, cada uno conectado a su proyecto de Supabase (`system-architecture.md` §12). Las variables `VITE_*` quedan fijas al compilar, así que cada entorno necesita su propia compilación.

### Restricción cruzada con Mercado Pago

El cobro se integra con **Checkout Pro**: la app redirige al sitio de Mercado Pago y ningún dato de tarjeta pasa por el dominio de Bafri. Es el flujo que ya describe `system-architecture.md` §7.1.

Los términos de Cloudflare (§2.2.1(h)) prohíben procesar o recolectar datos de tarjeta en sitios con servicios gratuitos. **Si el cobro pasara a un formulario embebido (Bricks o Checkout API), hay que revisar este ADR antes de implementarlo** y prever el plan pago.

---

## Consequences

**Positivas:**
- Sin costo por puesto ni por pedidos a archivos estáticos, con uso comercial permitido.
- La configuración queda versionada y se revisa por PR.
- Permite completar las Redirect URLs de Supabase Auth, pendientes desde el Sprint 1.
- El dominio, el DNS y el captcha (Turnstile) se pueden administrar en la misma cuenta.

**Negativas / Restricciones:**
- El medio de pago queda condicionado a Checkout Pro mientras se use el plan gratuito.
- Las vistas previas por rama son más básicas que las de Vercel.
- Con *Workers Caching* activo, los pedidos a estáticos se cobran. No activarlo sin revisar el costo.
- Cambiar de plataforma después obliga a rehacer DNS, URLs de Auth y registros de correo.

---

## Alternatives Considered

| Alternativa | Motivo de descarte |
|---|---|
| **Vercel** | El plan gratuito no admite uso comercial. El pago cuesta US$ 20 por mes por desarrollador, hasta US$ 60 para el equipo. |
| **Cloudflare Pages** | Sigue vigente, pero la documentación orienta los proyectos nuevos a Workers. |

---

## Fuera de este ADR

- **Organización de Supabase compartida con PodioGo:** no cambia el proveedor ni la arquitectura. Se documenta en `docs/setup/`, como define la RFC-005.
- **Pasos de configuración:** `docs/setup/despliegue.md`.
- **Dominio definitivo:** pendiente. Condiciona la impresión de los QR (RFC-006, en revisión).
