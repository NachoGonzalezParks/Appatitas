# RFC-005: Dónde y cómo desplegamos Bafri

**Estado:** Aprobado e incorporado al corpus (2026-12-28) — corpus en v1.4
**Autor:** Ale (dev3)
**Fecha:** 2026-12-13
**Aprobación requerida:** **Todo el equipo** — `SDD_LOCK.md` §4.1, fila *"Cambio de proveedor
tecnológico"* (ADR nuevo + `system-architecture`)

---

## Resolución

| Decisión | Resultado |
|---|---|
| **1. Plataforma del front** | **Cloudflare**, con Workers y Static Assets |
| **2. Organización de Supabase** | **Compartida con PodioGo** |

**Condición de la decisión 1:** Mercado Pago se integra con **Checkout Pro** (redirección). El formulario de tarjeta embebido no es compatible con el plan gratuito de Cloudflare (§2.2.1(h)).

**Aprobación:** Trini (dev1) por comentario en la PR #62 (16/12). Nacho (dev2) de palabra, en la reunión de equipo de diciembre. Ale (dev3), autor.

**Aplicado en:** ADR-008, `SDD_LOCK.md`, `system-architecture.md` y `docs/setup/despliegue.md`. Falta acordar cuándo se separa la organización de Supabase, y cerrar el pendiente de `handoff-dev2-sprint1.md` cuando exista la URL. El resto del documento conserva el análisis previo a la decisión.

---

## Qué se decide acá

**Hoy no está decidido ni escrito en ninguna parte dónde se publica el front de Bafri.** No hay ADR
de despliegue, no hay cuenta en ninguna plataforma, y no hay URL de staging. Este RFC existe para
cerrar eso.

Son **dos decisiones**, y se pueden votar por separado:

| | Qué hay que decidir | Quién decide |
|---|---|---|
| **1** | **En qué plataforma se despliega el front** (Vercel o Cloudflare), y dejar asentada la regla de reescritura del SPA, que hoy falta y es un defecto | Todo el equipo |
| **2** | **Si Bafri comparte organización de Supabase con PodioGo**, el otro proyecto en el que trabajo. Hay ahorro y hay contras, y la contra principal no es técnica: es de titularidad | Todo el equipo, conmigo |

La decisión 2 no cambia de proveedor —Supabase sigue siendo Supabase, ADR-001 no se toca— y se
puede partir a un RFC propio si al equipo le resulta más claro. La pongo acá porque las dos tocan
el mismo momento: el paso de "corre en local" a "está publicado".

---

## Motivación

### 1. El corpus normativo no dice dónde se despliega el front

Hay ADR para Supabase, Auth/RLS, PostGIS, Mercado Pago, PWA, notificaciones y testing. Para el
despliegue no hay ninguno. Medido sobre el repositorio:

```sh
grep -rni "vercel\|cloudflare\|netlify" --include=*.ts --include=*.vue --include=*.json \
  --include=*.md --include=*.sql --include=*.toml .        # cero resultados
```

### 2. La app no tiene regla de reescritura de SPA, en ningún formato

No hay `vercel.json`, ni `_redirects`, ni `netlify.toml`, ni `wrangler.jsonc`. Una SPA con
`vue-router` en modo *history* necesita que el servidor devuelva `index.html` para cualquier ruta
que no sea un archivo. Sin eso, **entrar directo a una ruta profunda o recargar la página da 404**
apenas se despliegue, en cualquier plataforma. Hoy no se nota porque el dev server de Vite lo
resuelve solo.

### 3. Hay un pendiente esperando esto

`docs/handoff-dev2-sprint1.md:52` dice *"Pendiente: sumar la URL del front en staging cuando haya
deploy (hoy no existe)"*. Las Redirect URLs de Supabase Auth no se pueden terminar de configurar
hasta que esa URL exista.

---

## Cambio propuesto

# Decisión 1 · La plataforma de despliegue

Tres partes, separadas a propósito, porque **sólo la tercera es opinable**:

### A. La regla de reescritura del SPA — no depende de la plataforma

Que el despliegue devuelva `index.html` para toda ruta sin archivo. Es un requisito del front tal
como está construido, no una preferencia de hosting. Son entre una y cuatro líneas según la
plataforma, y **conviene dejarlo asentado en las especificaciones aunque la plataforma todavía no
esté elegida**, porque el defecto existe igual.

En Cloudflare la clave va **adentro** del objeto `assets`, no en la raíz del archivo (lo verifiqué
el 2026-12-13, y la versión anterior de este borrador lo tenía ambiguo):

```jsonc
// wrangler.jsonc
{
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

### B. Qué queda afuera del hosting — aclaración, para no sobre-especificar

- El **cron diario de HU-009** (`health-alerts-cron`, `0 9 * * *`) lo dispara **Supabase**
  (`pg_cron` o su programador), no el hosting. No entra en esta decisión.
- Las **Edge Functions** siguen en Supabase, sin cambios. ADR-001 no se toca.
- Las variables `VITE_*` se cargan en el panel de la plataforma elegida.

O sea: lo único que el hosting tiene que hacer es **servir ~340 KB de archivos estáticos** (el
`dist/` actual) por HTTPS, con auto-deploy al pushear. Nada más.

### C. Vercel o Cloudflare

| | **Vercel** | **Cloudflare** (Workers con Static Assets) |
|---|---|---|
| Uso comercial en el plan gratuito | **No lo permite** (Términos §4: *"personal or non-commercial use"*) | **Lo permite.** Leído en sus términos legales, no sólo en la doc de precios. **Con una condición que nos apunta: ver abajo** |
| **Qué hace la plataforma con el contenido del plan gratuito** | **Términos §3: en Hobby y en el Pro de prueba,** *"we may use Your Content to train our artificial intelligence (AI) and machine learning models"*. Se puede apagar desde los ajustes de la cuenta; en el Pro pago viene apagado | **Lo contrario:** *"does not reference or use any Customer Content except as needed to provide the Services"* |
| **Costo con uso comercial** | **US$ 20/mes por puesto de desarrollador.** Somos tres → hasta **US$ 60/mes** (los puestos *Viewer* son gratis) | **US$ 0.** Los pedidos a archivos estáticos no se cuentan ni se cobran (ver la nota ⁽¹⁾) |
| Pedidos y banda en el gratuito | 1M pedidos al CDN y 100 GB/mes | Sin límite para estáticos |
| Auto-deploy al pushear | Sí | Sí — 3.000 minutos de build/mes gratis |
| Dominios propios | 50 por proyecto en el gratuito | 100 **por zona** (o sea por dominio), sin distinción de plan. No es la misma unidad, no se comparan de frente |
| Config de la SPA | `vercel.json`, 4 líneas | `wrangler.jsonc`, la clave `not_found_handling` **dentro del objeto `assets`** |
| Previews por rama | Muy buenas, automáticas, con comentarios | Las hay, más crudas |
| Analítica | Gratis, 50k eventos/mes | Disponible en todos los planes. La doc dice *"without compromising user privacy"*; **no dice que no use cookies** ⁽²⁾ |
| Riesgo de churn | Un producto, estable | Pages y Workers conviven. La doc empuja a Workers, pero **no declara a Pages deprecado ni da fecha** ⁽³⁾ |

⁽¹⁾ Con *Workers Caching* activo sí se cobran: *"requests served from the Worker's cache are billed
at the same per-request rate"*, y eso incluye los estáticos. Sin caché activo, no se cobra nada.
⁽²⁾ Lo verifiqué el 2026-12-13 y **corrijo un dato que yo mismo había puesto mal**: la página de Web
Analytics no afirma que sea sin cookies. Si a alguien le importa ese punto, hay que leer su
documentación de privacidad, que no leí.
⁽³⁾ También corregido. La doc de migración dice *"Unlike Pages, Workers has a broader set of features
available"* y habla de Pages en pasado, pero en ninguna parte dice que esté deprecado ni da una
fecha de fin. O sea: hay una dirección clara, no un plazo.

**El dato que más pesa: Vercel Pro se cobra por puesto de desarrollador.** Somos tres, y Bafri va a
facturar (Mercado Pago Marketplace, HU-017), así que el plan gratuito no corresponde. En Cloudflare
el costo del equipo es cero, porque no se cobra ni por puesto ni por estáticos.

**El segundo dato, que apareció al reverificar:** el §3 de los Términos de Vercel dice que en Hobby
—y en el Pro de prueba— *"we may use Your Content to train our artificial intelligence (AI) and
machine learning models"*, y que ese contenido puede compartirse con terceros para que mejoren los
suyos. Tres precisiones, para que no suene ni peor ni mejor de lo que es:

- **"Your Content" es lo que uno sube a Vercel**, o sea el front compilado. La base de Bafri vive en
  Supabase, no en Vercel, así que los datos de salud de HU-009 **no pasan por ahí**.
- **Se puede apagar:** *"You may opt-out of Model Training at any time by adjusting your Team
  account settings"*. Es gratis, es un interruptor, y no dice si alcanza a lo ya usado.
- **En el Pro pago viene apagado** y hay que optar por entrar.

O sea: no es un impedimento para elegir Vercel, es **un paso de configuración que hay que acordarse
de dar el día que se abra la cuenta**. Lo dejo asentado justamente porque es el tipo de cosa que
después nadie vuelve a mirar. En Cloudflare pasa lo contrario: sus términos dicen que no usa el
contenido del cliente salvo para prestar el servicio.

### El tercer dato, y es el único que puede invalidar la opción gratuita de Cloudflare

Leí también los **términos legales** de Cloudflare, no sólo su documentación de precios. Lo bueno
primero: **no hay ninguna cláusula de uso no comercial**, ni en el
[Self-Serve Subscription Agreement](https://www.cloudflare.com/terms/) ni en los términos de la
Developer Platform. Eso queda confirmado contra el texto legal y no por ausencia en una página
técnica.

Pero su **§2.2.1(h)** prohíbe *"process or collect personal or business credit card information on
any web property that is receiving Free Services"*. **En el plan gratuito no se pueden recolectar
datos de tarjeta en el sitio.** Y Bafri cobra: **HU-017** es Mercado Pago Marketplace.

**Esto hay que contestarlo antes de votar la decisión 1, y yo no lo puedo contestar solo**, porque
depende de cómo vayamos a integrar el pago:

| Cómo se integre Mercado Pago | ¿Sirve el gratuito de Cloudflare? |
|---|---|
| **Checkout Pro** — se crea la preferencia en el back y se **redirige** al sitio de Mercado Pago | **Sí.** Ningún dato de tarjeta toca nuestro dominio |
| **Bricks / Checkout API / iframe** — el formulario de tarjeta vive **adentro** de la app | **No.** La cláusula se activa y habría que pasar al plan pago |

Dato de referencia, no de autoridad: en PodioGo el cobro es Checkout Pro y lo verifiqué contra el
código —cero SDK de pago, cero scripts de terceros, y la pantalla hace un `window.location.href` al
sitio del proveedor—, así que ahí la cláusula no se activa. Pero **eso no decide nada de Bafri**: lo
decide cómo integremos nosotros, y por lo que sé todavía no está definido. Los términos tampoco
definen *"process or collect"*, así que **no está escrito** si un iframe cuenta.

**Mi propuesta operativa:** que la elección de integración de Mercado Pago quede nombrada en el
ADR-008 como una restricción cruzada, en una línea — *"si el cobro se integra embebido, el plan
gratuito de Cloudflare deja de aplicar"*. No es para decidirlo hoy; es para que el día que alguien
elija Bricks sepa que está moviendo también la cuenta del hosting.

A favor de Vercel: las previews por rama y el rollback son mejores, y para un equipo que revisa
entre varios eso vale algo concreto. La contra de Cloudflare es que la plataforma está en
movimiento: si se elige Cloudflare, conviene ir directo a Workers con Static Assets en vez de armar
sobre Pages, aunque Pages hoy siga funcionando y recibiendo proyectos.

Para lo que Bafri necesita, la diferencia **técnica** entre las dos es ninguna: las dos son un CDN
con HTTPS y auto-deploy. La diferencia es de plata, de qué dicen los términos, y de comodidad de
revisión.

---

# Decisión 2 · ¿Compartimos organización de Supabase con PodioGo?

**El contexto, para que nadie tenga que adivinarlo:** trabajo también en PodioGo, un sistema de
torneos deportivos, que está más cerca de producción que Bafri y también corre sobre Supabase. En
Supabase el plan Pro **se cobra por organización, no por proyecto**, así que dos proyectos bajo una
misma organización salen menos que dos organizaciones. De ahí la pregunta.

Hoy están separados: el proyecto de Bafri está en otra cuenta y el de PodioGo en la mía.

### Los números, medidos contra la página de precios y reverificados el 2026-12-13

| Configuración | Costo mensual |
|---|---|
| Una organización Pro con los dos proyectos | **US$ 35** (US$ 25 del plan + US$ 20 de cómputo − US$ 10 de crédito incluido). Este caso está como ejemplo textual en la página de precios |
| Dos organizaciones Pro, una por proyecto | **US$ 50** |
| Bafri solo, en su propia organización Pro | **US$ 25** |

O sea que compartir ahorra **US$ 15/mes (US$ 180 al año)** sobre el total de los dos proyectos.
Cómo se reparta ese total entre Bafri y PodioGo es justamente una de las cosas a conversar.

### A favor

- **El ahorro**, que son los US$ 15/mes de arriba.
- **Ningún proyecto de una organización Pro se pausa por inactividad.** Hoy Bafri está en Free y
  **se pausa tras una semana sin uso** — que es exactamente lo que nos pasa mientras no haya
  usuarios. Esto es una molestia de desarrollo concreta, no sólo un beneficio de producción.
- **Backups diarios** (7 días de retención) para los dos proyectos.
- **El traspaso no toca el código de la app, y no tiene corte de servicio** entre organizaciones del
  mismo plan ni de Free a Pro (la doc dice *"None"* en los dos casos). Se conservan el ref del
  proyecto, la API URL, las claves —`anon` y `service_role` incluidas—, el JWT secret y las cadenas
  de conexión: cero variables de entorno que retocar. **Sí hay algunos pasos manuales**, y los dejo
  abajo entre las contras; decir "no toca nada" sería exagerar.
- Un solo lugar donde mirar facturación, uso y cuotas.

### En contra

- **Titularidad, y es la contra principal.** Una organización tiene un Owner, y de esa cuenta
  dependen los accesos. Si Bafri entra en mi organización, la infraestructura del equipo pasa a
  colgar de mi cuenta personal. Eso hay que quererlo explícitamente, no que pase de costado.
- **Factura mezclada.** Una sola factura para dos proyectos de dos negocios distintos. Para dividir
  costos hay que prorratear a mano.
- **Las cuotas se comparten.** Los 250 GB de banda y los 100.000 usuarios activos mensuales son
  **por organización**. Hoy sobra de lejos, pero si uno de los dos proyectos crece, se come la
  cuota del otro.
- **Separar después cuesta.** Si el equipo se reorganiza, o si Bafri arma su propia estructura
  (sociedad, facturación propia), hay que volver a traspasar: se puede, pero vuelve a correr todos
  los chequeos y no tiene deshacer inmediato.
- **El traspaso necesita permisos cruzados.** Pide ser Owner de la organización de origen y miembro
  de la de destino, con la misma cuenta. O sea que alguien del equipo tiene que nombrarme Owner, o
  hacer el traspaso desde adentro invitándome.
- **Hay pasos manuales: pocos, pero reales.** Los tokens de acceso personal acotados a la
  organización de origen **dejan de funcionar** y hay que rehacerlos contra la de destino; las apps
  conectadas por OAuth y los clientes MCP autorizados para la organización vieja pueden necesitar
  reautorización; y si hubo que desconectar GitHub para traspasar, después hay que reconectarlo.
  Ninguno toca el repositorio, pero alguien los tiene que hacer.
- **Quien esté en la organización de origen y no en la de destino pierde el acceso al proyecto.** El
  traspaso no cambia roles: pasa a valer el rol que cada uno tenga en la organización de destino.
- **Paso cero, fácil de pasar por alto:** el plan Free da dos proyectos gratis y el límite cuenta en
  **todas** las organizaciones donde uno es Owner o Administrator, no por organización. Hay que
  contar los proyectos activos antes de mover nada, o el traspaso se traba a mitad de camino.

### Las variantes, que no son sólo sí o no

1. **Compartir organización.** US$ 35 entre los dos. El ahorro máximo y el enredo de titularidad.
2. **Organización propia de Bafri en Pro, del equipo.** US$ 25 sólo para Bafri. Más caro que
   compartir, pero la titularidad queda donde corresponde y no hay nada que desarmar después.
3. **Compartir sólo mientras dure el desarrollo, y separar antes de producción.** Aprovecha ahora
   lo del no-pausado —cuando la plata no importa— y evita el enredo cuando empieza a importar. La
   contra es que son dos traspasos en vez de uno.
4. **No compartir y quedarse en Free** hasta que el pausado o los usuarios obliguen. Es lo que
   pasa si no decidimos nada.

### Mi posición

Todavía no la tengo tomada. Lo que traigo son las cuatro variantes con los números medidos, no una
preferencia. Como soy parte interesada —la organización en cuestión sería la mía—, prefiero que la
decisión salga en conjunto.


---

## HU afectadas

Ninguna cambia de alcance. Las que dependen de que exista una **URL pública estable**:

- **HU-001** y **HU-005** (registro de Tutor y de Proveedor) — el link de confirmación del mail
- **HU-009** (alertas de salud) — los links del mail y del web push apuntan a la app
- **HU-017** (reserva y confirmación) — los callbacks de Mercado Pago

**Confirmar estos números contra `traceability.md` antes de aprobar.** Los puse leyendo
`SDD_MASTER.md`, no la matriz.

La decisión 2 no afecta ninguna HU: el proyecto conserva URL y claves.

---

## Documentos a actualizar

| Documento | Qué cambia |
|---|---|
| `docs/system-architecture.md` (🔒 v1.2) | Sumar el despliegue del front a capas y tecnologías |
| `docs/adrs/ADR-008-plataforma-de-despliegue.md` | **Nuevo** (decisión 1) |
| `docs/SDD_LOCK.md` §1 | Sumar RFC-005 y ADR-008 al corpus |
| `docs/setup/` | Cómo desplegar, cómo correr un preview, y bajo qué organización de Supabase vive el proyecto (decisión 2) |
| `docs/handoff-dev2-sprint1.md` | Cerrar el pendiente de la URL de staging |

*El número de ADR es el siguiente libre según el corpus de `SDD_LOCK.md` §1. Ojo que en
`docs/adrs/` hay numeración duplicada de una tanda vieja (dos ADR-002, dos ADR-003, dos ADR-004);
el corpus normativo lista una sola serie, y es la que vale.*

---

## Tablas afectadas

**Ninguna.** No se agrega ni se modifica ninguna tabla, en ninguna de las dos decisiones.

---

## Reglas de negocio afectadas

**Ninguna.** Verificar si alguna RN de notificaciones fija el dominio de los links que se mandan;
si lo fija, la RN pasa a depender del dominio y conviene que lo diga de forma neutral.

---

## Riesgos

**De la decisión 1:**

1. **Desplegar sin la regla de reescritura → 404 en todo link profundo.** Es el riesgo de **no**
   hacer nada, y el que motiva este RFC.
2. **Cloudflare empuja de Pages a Workers, pero no declaró a Pages deprecado ni dio fecha.** Si se
   elige Cloudflare, ir directo a Workers con Static Assets: no hay plazo de corte, pero la
   documentación nueva está escrita para Workers y a Pages lo nombra en pasado.
3. **Vercel: el plan gratuito no admite uso comercial.** El costo aparece el día que Bafri facture,
   no antes, y escala con la cantidad de desarrolladores.
4. **Vercel Hobby: el entrenamiento de modelos viene activado** (Términos §3) y **hay que apagarlo a
   mano** en los ajustes de la cuenta. El riesgo acá no es el alcance —el contenido que ve Vercel es
   el front compilado, no la base— sino **olvidarse de apagarlo**. Si se elige Vercel, que el paso
   quede escrito en `docs/setup/` y no en la memoria de quien abra la cuenta.
5. **Cloudflare gratuito: no se pueden recolectar datos de tarjeta en el sitio** (§2.2.1(h) de su
   acuerdo). Si HU-017 termina con el formulario de pago embebido en vez de redirigir a Mercado
   Pago, **la opción gratuita se cae** y hay que pasar al plan pago. Es el único escenario en que el
   análisis de costos de arriba se da vuelta, así que conviene nombrarlo en el ADR.
6. **Cambiar de plataforma después** de tener dominio y usuarios cuesta más que ahora: hay que
   rehacer las Auth URLs de Supabase, el DNS y los registros del correo.
7. **El DNS ya está en el camino crítico.** `technical-backlog.md:464` lista la *verificación DNS de
   Resend* entre los procesos externos. Conviene decidir **dónde vive el DNS** junto con el
   hosting, porque el correo y el sitio comparten panel.

**De la decisión 2:**

8. **Traspasar sin contar los proyectos gratis activos** deja el traspaso trabado a mitad de camino
   (ver el paso cero, arriba).
9. **El traspaso no tiene deshacer inmediato.** Se puede volver a traspasar, pero vuelve a correr
   todos los chequeos, y un traspaso hacia una organización Free se lleva los add-ons sin
   restituirlos.
10. **Dependencia de una cuenta personal** si se elige compartir. Mitigable nombrando a más de una
   persona con rol en la organización, pero el Owner sigue siendo uno.
11. **Volver a una organización Free está más bloqueado de lo que parece.** Branches, log drains, MFA
   avanzado y Pipelines **impiden** el traspaso hacia Free y hay que sacarlos a mano primero; los
   add-ons se pierden y no se restituyen al volver. Y hacia Free sí hay corte: la base reinicia en
   Nano (*"about a minute"*) y el servicio de Auth se reinicia para aplicar los ajustes del plan.
   Importa sobre todo si alguna vez hay marcha atrás.

---

## ADR requerido

- **Decisión 1: sí, ADR-008, nuevo.** No modifica ADR-001 (Supabase sigue igual), ni ADR-005 (la
  arquitectura PWA no cambia), ni ADR-006 (las notificaciones siguen saliendo de Supabase + Resend).
- **Decisión 2: no hace falta ADR.** No cambia de proveedor ni de arquitectura: cambia la
  titularidad y la factura. Alcanza con dejarlo escrito en `docs/setup/` y nombrado en `SDD_LOCK`
  §1. Si el equipo prefiere que quede como decisión formal, puede ir como ADR-009.

---

## Anexo: de dónde salen los números

Relevado el 2026-12-02/03 y **reverificado página por página el 2026-12-13**.

**Lo central no cambió:** el puesto de desarrollador de Vercel a US$ 20, la cláusula de uso no
comercial del Hobby (sigue en §4), los estáticos gratis e ilimitados de Cloudflare, los 3.000
minutos de build, y toda la facturación de Supabase (US$ 25 por organización, US$ 10 de crédito,
Micro a US$ 10, dos proyectos gratis contados entre organizaciones, pausa a la semana, backups de 7
días, 250 GB y 100.000 MAU por organización). El ejemplo de los **US$ 35** para dos proyectos en una
organización está textual en la página de precios de Supabase.

**Lo que sí cambió respecto del borrador anterior** son tres correcciones mías y un dato nuevo, todos
marcados en el cuerpo: los 100 dominios de Cloudflare son por *zona* y no por proyecto; su analítica
**no** está documentada como libre de cookies; Pages **no** está deprecado ni tiene fecha; y
aparecieron **dos cláusulas legales** que no estaban — el §3 de Vercel sobre entrenamiento de modelos
con el contenido del Hobby, y el §2.2.1(h) de Cloudflare sobre datos de tarjeta en el plan gratuito.

Las dos salieron de leer los **términos legales**, no la documentación técnica. Vale anotarlo como
método: en la primera pasada di por buena la frase *"Cloudflare no tiene cláusula equivalente"*
mirando sólo su página de precios, que es técnica. **Eso no era una verificación, era no haber
mirado** — y la cláusula que apareció al mirar es justamente la que más nos apunta.

Fechas de última modificación que declaran las páginas: Hobby de Vercel 2026-11-12, Términos de
Vercel 2026-10-19, precios de Cloudflare 2026-12-08, Static Assets y guía de migración 2026-11-30,
límites de Workers 2026-11-25, límites de Builds 2026-10-28, Web Analytics 2026-04-16. Las páginas de
Supabase no declaran fecha.

- **Vercel** — [Terms of Service](https://vercel.com/legal/terms) (§3 entrenamiento, §4 uso no comercial) · [Pricing](https://vercel.com/pricing) · [Hobby Plan](https://vercel.com/docs/plans/hobby)
- **Cloudflare, documentación** — [Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [Static Assets](https://developers.cloudflare.com/workers/static-assets/) · [Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/) · [Workers Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Web Analytics](https://developers.cloudflare.com/web-analytics/)
- **Cloudflare, términos legales** — [Self-Serve Subscription Agreement](https://www.cloudflare.com/terms/) (12/09/2025 — §2.6 servicios gratuitos, **§2.2.1(h) datos de tarjeta**) · [Service-Specific Terms — Developer Platform](https://www.cloudflare.com/service-specific-terms-developer-platform/) (28/09/2026 — ítem 5, el contenido del cliente) · [Website Terms of Use](https://www.cloudflare.com/website-terms/) (01/08/2025), que su propio texto aclara que **no** aplica a los productos
- **Supabase** — [Pricing](https://supabase.com/pricing) · [About billing](https://supabase.com/docs/guides/platform/billing-on-supabase) · [Transfer a project](https://supabase.com/docs/guides/platform/project-transfer) · [What changes on transfer](https://supabase.com/docs/guides/platform/project-transfer/what-changes)

**Lo que queda sin cerrar, y conviene no darlo por cierto en ningún sentido:**

1. Si Cloudflare Web Analytics usa cookies. Su página de producto dice *"without compromising user
   privacy"* y nada más concreto.
2. El [overview de los Service-Specific Terms](https://www.cloudflare.com/service-specific-terms-overview/)
   y los límites numéricos del plan Free, que el §1 del acuerdo incorpora por referencia desde la
   documentación. Ninguno de los dos se leyó.

*(La pregunta sobre los términos legales de Cloudflare estaba acá en la versión anterior de este
borrador. Se leyeron el 2026-12-13 y pasaron al cuerpo: no hay restricción de uso comercial, pero sí
la cláusula de los datos de tarjeta.)*

Las mediciones sobre el repositorio (el `grep` de arriba, el peso de `dist/`, la ausencia de regla
de reescritura) se pueden repetir con los comandos que están al lado de cada una.
