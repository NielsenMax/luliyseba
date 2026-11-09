# Luli y Seba

Webapp de fotos en vivo para el casamiento. Los invitados escanean el QR del
cartel, sacan fotos, y aparecen al instante en la pantalla del salón. Además hay
corazones, La Gran Rosca (ocho misiones con foto, y los primeros 30 en
completarlas se llevan algo), un libro de firmas y agrupamiento de caras para
que cada uno encuentre las suyas.

Sin instalar nada y sin cuentas. La contraseña de la fiesta viaja dentro del
QR, así que cada uno pone sólo su nombre.

## Cómo funciona

```
Cloudflare Pages       →  el frontend
Pages Functions        →  3 endpoints: /api/join, /api/upload, /api/purge
Cloudflare R2          →  las fotos (egress gratis)
Supabase Postgres      →  metadata + Realtime para la pantalla
```

Las fotos nunca pasan por Supabase, así que el plan gratuito alcanza de sobra.

## Rutas

| Ruta | Quién | Qué |
|---|---|---|
| `/#c=CODIGO` | invitados | fotos, La Gran Rosca, libro de firmas, tus caras |
| `/screen#c=CODIGO` | el salón | slideshow con el QR, firmas, La Gran Rosca y podio |
| `/admin` | los novios y el Contacto | moderar, pantalla, momentos, misiones, ganadores, caras |
| `/cartel#c=CODIGO` | para imprimir | el cartel A6 de La Gran Rosca con el QR |

La pantalla del salón acepta el código de invitado, pero si entra con el de
**anfitrión** además agrupa las caras mientras pasa las fotos.

## Estado del aprovisionamiento

| Recurso | Estado |
|---|---|
| Proyecto Supabase `boda-luliyseba` (`hdqxikptsiezbuvzogte`) | listo, region `sa-east-1` |
| Migraciones `0001` a `0012` | aplicadas (el historial de Supabase sólo registra `0001` y `0002`: no usar `supabase db push`) |
| CORS del bucket R2 (`r2-cors.json`) | aplicado: hace falta para leer los píxeles al detectar caras |
| RLS verificado contra `anon` | sin token no se lee ni se escribe nada |
| Bucket R2 `luliyseba-media` | creado |
| Proyecto Pages `luliyseba` | desplegado en luliyseba.pages.dev |
| Secrets `SUPABASE_URL`, `SIGNING_KEY_JWK` | cargados |
| Secrets `GUEST_CODE`, `HOST_CODE` | cargados (provisorios, cambiar) |
| Repo | github.com/NielsenMax/luliyseba (privado) |
| Clave de firma importada en Supabase | importada y rotada (kid `124ac98a…`) |
| Dominio `luliyseba-media.fernet.cc` → R2 | conectado y sirviendo |
| Dominio `luliyseba.fernet.cc` → Pages | conectado, con certificado |
| Flujo completo verificado en producción | sí, ver abajo |

## Puesta en marcha

### 1. Importar la clave de firma en Supabase

Es el paso que desbloquea todo el auth. La clave ya está generada en
`signing-key.jwk` (ignorada por git) y cargada como secret del Worker; falta
que Supabase la conozca para poder verificar los tokens que firma `/api/join`.

1. Dashboard → Settings → **JWT signing keys**.
2. Importar `signing-key.jwk` como **standby key**.
3. **Rotate key** para activarla.

La rotación es **efectiva al instante** para nosotros. El JWKS se cachea 10
minutos en el edge y otros 10 en las librerías cliente, pero los productos de
Supabase (Data API, Realtime, Storage) no leen ese cache, y son los únicos que
verifican nuestros tokens. La espera de 20 minutos aplicaría solo si
verificáramos los JWT por nuestra cuenta.

Supabase sí impone ~5 minutos entre cambios de estado de una clave.

### 2. Los dos códigos

```bash
wrangler pages secret put GUEST_CODE --project-name luliyseba   # va en el QR de las mesas
wrangler pages secret put HOST_CODE  --project-name luliyseba   # abre /admin
```

Que sean distintos y que el de anfitrión no se pueda adivinar desde el de invitado.

El de invitados es **la santina**. Se compara sin mayúsculas, espacios ni
tildes, porque es una palabra que se dice en voz alta: `La Santina`,
`lasantina` y `la santína` entran igual. El de anfitrión se compara exacto.

### 3. Los carteles de las mesas

En `/admin` → `Evento` está el QR para bajar, el link para copiar y el
**Cartel**: el texto de La Gran Rosca con el QR, en A6 y con línea de corte, listo
para imprimir desde el navegador. El QR sale bordó sobre crema. Probalo desde
la distancia de la mesa antes de mandarlo a imprimir.

El admin tiene que estar abierto con el link de invitados (`/admin#c=CODIGO`)
para poder armar el QR.

### 4. Dominios

En R2 → `luliyseba-media` → Settings, conectá **luliyseba-media.fernet.cc** y
habilitá acceso público. No es opcional: el endpoint `r2.dev` está rate-limited
y Cloudflare dice que no es para producción.

En Pages → `luliyseba` → Custom domains, agregá **luliyseba.fernet.cc**.

El subdominio de media es hermano y no anidado a propósito. El Universal SSL
gratuito cubre `*.fernet.cc` pero **un solo nivel**: `media.luliyseba.fernet.cc`
quedaría sin certificado y necesitaría el Advanced Certificate Manager, que es
pago.

### 5. Desarrollo

```bash
npm install
npm run pages:dev     # frontend + functions, contra el Supabase real
```

Para probar los endpoints en local, poné los mismos valores en `.dev.vars`
(está en `.gitignore`).

### 6. Deploy

Cada push a `main` despliega a producción solo
(`.github/workflows/deploy.yml`). El proyecto de Pages es de subida directa, no
está conectado a git: el workflow arma el sitio y lo sube con wrangler, igual
que a mano. Necesita, en el repo de GitHub:

| Nombre | Tipo | Qué es |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | secret | token con permiso *Account → Cloudflare Pages → Edit* |
| `CLOUDFLARE_ACCOUNT_ID` | variable | la cuenta de Cloudflare |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | variable | los mismos valores que `.env`; van dentro del sitio, no son secretos |

Si falta alguna de las dos de Supabase, el build falla en vez de publicar una
página que no llega a la base. Los secretos de las functions (`GUEST_CODE`,
`HOST_CODE`, la clave de firma) viven en Cloudflare y el deploy no los toca.

A mano, desde cualquier rama:

```bash
npm run build
wrangler pages deploy dist --project-name luliyseba --branch main
```

Sin `--branch main`, desde otra rama queda como preview y no llega a
`luliyseba.fernet.cc`.

## Verificación en producción

Corrido contra `luliyseba.fernet.cc` y el proyecto real, no contra local.

| Prueba | Resultado |
|---|---|
| Código equivocado en `/api/join` | 403 `wrong_code` |
| Código de invitado | token con `host: false` |
| Código de anfitrión | token con `host: true` |
| Lectura sin token, solo con la publishable key | `[]` en `photos`, `settings` y `guests` |
| Invitado inserta foto con `guest_id` ajeno | 403, RLS lo rechaza |
| Token con `host` forjado a `true` | 401, la firma no valida |
| Subida sin token | 401 |
| Subida de un content-type no permitido | 415 |
| Subida, descarga por el dominio de media | 200, bytes idénticos |
| Anfitrión oculta una foto | aplicado |
| Invitado intenta ocultar una foto | sin efecto, RLS lo filtra |
| `/api/purge` con token de anfitrión | borra de R2, deja de servirse |
| `/api/purge` con token de invitado | 403 `not_allowed` |
| Corazón a nombre de otro | 403 |
| Pie de foto ajeno | sin efecto |
| Invitado reescribe `web_key` o `bytes` | revertido por el trigger |
| Invitado baja su propia foto | va a la papelera |
| Invitado reactiva una foto que ocultó el anfitrión | `not_allowed` |
| Invitado publica una consigna en vez de proponerla | rechazado |
| Firma de audio sin archivo | rechazada por el `check` |
| `record_faces` con token de invitado | `not_allowed` |
| `record_faces` con las caras apagadas | guarda 0 |
| Invitado lee la columna `embedding` | 403 |
| Reclamar un grupo y salirse | el grupo se borra y no se reconstruye |
| `like_count` con el trigger | sube y baja; un invitado no lo puede escribir |
| `album_stats` con token de invitado | `not_allowed` |
| Conteos por invitado y por consigna | del álbum entero, no de la página cargada |
| Cambiarse el nombre / renombrar a otro | lo primero sí, lo segundo sin efecto |
| Barrido de caras sobre 4 fotos de grupo | 12 caras, 9 grupos, ninguno con dos caras de la misma foto |
| Miniaturas de cara | recortadas y centradas sobre la foto original |
| Un primer plano que llena el cuadro | detectado a 320 con score 0.98; a 608 daba cero |
| Foto de una mesa y captura de pantalla | cero caras, que es lo correcto |
| Salirse de las caras y volver a entrar | la lista de bloqueo se llena y se vacía; la vista cambia sola |
| Lectura fallida de una foto | suma un intento y vuelve; a los 3 se da por vencida |
| Dos barridos sobre la misma foto a la vez | uno guarda, el otro devuelve 0 |
| Elegir dos veces la misma foto del rollo | el input se vacía y el segundo intento vale |
| Cola de subida que no responde | avisa en un segundo en vez de quedarse muda |

En la pantalla del salón vi en vivo la tarjeta del libro de firmas y la de
consignas entrando cada 7 diapositivas; el podio lo verifiqué sólo de diseño.

El reconocimiento de caras corrió de punta a punta dos veces: contra cuatro
fotos de grupo con poca luz, y después contra selfies y fotos de sobremesa.
Cada vuelta encontró fallas que no daban error visible — nueve en total —,
contadas en [docs/01-decisiones-fase-2-y-3.md](docs/01-decisiones-fase-2-y-3.md).

### La Gran Rosca, contra una base local

Corrido con las 12 migraciones sobre la imagen `supabase/postgres` 17, no
contra producción.

| Prueba | Resultado |
|---|---|
| 7 de 8 misiones | sin lugar |
| La octava | lugar 1, asignado por el trigger al subir la foto |
| Pedir el lugar otra vez | el mismo, no se duplica |
| Invitado escribe su lugar o se marca entregado | rechazado / sin efecto |
| Invitado lee los lugares de otros | no ve ninguno; el conteo total sí |
| Anfitrión marca entregado / cambia un número | sí / rechazado |
| Invitado propone una misión | rechazado por RLS |
| Con moderación: 8 fotos pendientes | cuentan, y no suman al contador público |
| Se retira una misión y alguien ya tiene las otras 7 | entra al pedir el lugar |
| Una foto bajada a la papelera | deja de contar |
| Foto vieja re-etiquetada a una misión | cuenta |
| Dos invitados terminan con transacciones superpuestas | lugares 4 y 5, en orden de llegada |
| Orden de las misiones en 20 000 invitados simulados | cada una primera ~1/8 de las veces |

Lo que **no** está probado todavía, y solo se prueba con gente y teléfonos de
verdad: Realtime llegando a la pantalla del salón, la cola de subida completa,
HEIC y orientación EXIF desde un iPhone, el test de modo avión, y grabar un
audio manteniendo apretado en un iPhone.

## La noche de la fiesta

- Abrí `luliyseba.fernet.cc/screen#c=CODIGO` en la máquina del proyector, en pantalla
  completa. Dejá la pestaña abierta: si se corta el wifi se recupera sola.
- Tené `/admin` abierto en el celular. Ocultar una foto son dos toques.
- En `Pantalla`, andá marcando el momento (Llegada, Ceremonia, Brindis, Fiesta,
  Madrugada). Cada foto queda archivada con el que esté prendido.
- **La Gran Rosca.** Las 8 misiones están en `Pantalla` → `Misiones`. Los
  invitados ya no pueden proponer. El Contacto entrega desde `/admin` →
  `Rosca`: número, nombre, las 8 fotos de cada uno (tocá el nombre) y el tilde
  de entregado. Si dos ganadores tienen el mismo nombre, la lista lo avisa:
  pedí la pantalla, el número es lo que vale.
- **Supabase gratis se pausa a los 7 días sin uso**, y con la base pausada la
  app no anda. Ya pasó una vez (8/11). Abrí la app el 12 o 13 para que cuente
  como uso, y otra vez durante la semana siguiente si los invitados todavía
  van a estar mirando el álbum.
- Las caras arrancan **apagadas**. Si las querés, prendelas en `Evento` y dejá
  la pantalla del salón abierta con el código de anfitrión. **Una sola pantalla
  barriendo**: con dos abiertas la segunda no rompe nada, pero tampoco ayuda.
- **Que la pestaña del proyector quede adelante.** Chrome congela el trabajo de
  las pestañas de fondo y el barrido se detiene hasta que vuelve a verse.
- Si algo no sube, la barra de abajo lo dice. Cerrar y volver a abrir la app
  reintenta todo lo que había quedado de lado.
- «No me agrupen» sólo puede tapar una cara que el sistema sepa que es tuya. Si
  alguien se excluye sin haberse marcado antes, el aviso de la app se lo dice.
- Borrar manda a la papelera y desaparece al instante de todos lados. Los
  archivos recién se van para siempre cuando vaciás la papelera.
- **Si hay que arreglar algo en caliente, avisá que recarguen.** La app se
  cachea como PWA: el deploy llega al celular recién en la segunda carga, y
  las pantallas que ya estaban abiertas siguen con la versión vieja hasta que
  alguien recarga.

## El día después

```bash
npm run download-all
```

Baja todo de R2 (originales y versiones web) a `./downloads`. Necesita `rclone`;
el script te dice cómo configurarlo.

Cuando cierren el álbum, `Evento → Borrar todas las caras` borra los vectores
para siempre. Las fotos quedan.

## Decisiones que conviene conocer

Las de las fases 2 y 3 están en [docs/01-decisiones-fase-2-y-3.md](docs/01-decisiones-fase-2-y-3.md),
con el porqué de cada una y qué haría distinto si no les cierran.

- **La estética sale de bodaluliyseba.com.ar, no de una foto de la invitación.**
  Los valores están leídos del sitio: bordó `#64252E`, crema `#F4EFE6`, azul
  aéreo `#CDD8E4`, y las tres tipografías (Libre Baskerville, Courier Prime,
  La Belle Aurore) en las mismas proporciones. La app se construye sobre la
  sección bordó del sitio porque un salón de noche quiere esa mitad de la
  invitación, no la gris papel.

- **El media se cachea 5 minutos, no un año.** Con `immutable` y un año de
  `max-age`, el edge de Cloudflare seguía sirviendo fotos ya borradas de R2, lo
  que hacía falsa la promesa de "vaciar la papelera". El egress de R2 es
  gratis, así que volver a pedirlas no cuesta nada.
- **La base vive en `sa-east-1` (São Paulo), no en Estados Unidos ni Canadá.**
  Medido desde Buenos Aires: ~125 ms contra ~250 ms desde `ca-central-1`. Se
  nota en cuánto tarda una foto en aparecer en la pantalla del salón.

- **Las fotos se achican en el celular** (2048 px, JPEG 85) antes de subir. Eso
  es lo que hace que la subida sea instantánea con el wifi saturado de un salón.
  El original sube después, en segundo plano.
- **Cola en IndexedDB**: si no hay señal, la foto se guarda y sube sola cuando
  vuelve. Cada paso se persiste, así que recargar la página no duplica ni pierde
  nada.
- **No usamos el login anónimo de Supabase** porque su rate limit es por IP, 30
  por hora, y en un salón todos los invitados salen por la misma IP del wifi.
- **HEIC de iPhone** se resuelve con `createImageBitmap`, que en Safari usa el
  decodificador del sistema. No hace falta ninguna librería.
- **El motor de caras pesa 7 MB y ningún invitado lo descarga.** Está en un
  bundle aparte, excluido a propósito del caché del service worker, y sólo lo
  carga la pantalla del salón. Un invitado baja 597 KB.
- **Los vectores de caras no salen de Postgres.** La columna `embedding` está
  revocada para `authenticated`: se lee el recuadro y el grupo, nunca el vector.
- **Nada lee una tabla entera.** Las fotos se piden de a 60, los corazones
  viajan como un número en la fila de la foto, y los totales de la consola los
  cuenta Postgres. La versión anterior sumaba lo que tuviera cargado, que con
  cinco mil fotos es cualquier cosa.
- **El barrido de caras pide su propia copia de cada foto** (`?faces=1`). El
  proyector ya mostró esa misma URL con un `<img>` común, y el navegador le
  devuelve al pedido con CORS la copia cacheada sin permiso y la rechaza. Sin
  esto, casi ninguna foto se procesa y no hay ningún error a la vista.
- **Editar fotos a mano desde psql o el editor SQL de Supabase funciona**, pero
  no era así: los triggers que impiden que un invitado reescriba columnas que no
  son suyas también ataban a `postgres`, donde no hay JWT, y revertían la edición
  sin avisar. Desde la migración `0006` sólo atan a quien llega con un token.
