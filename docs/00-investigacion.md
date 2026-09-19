# Investigación: app de fotos en vivo para el casamiento de Lu y Seba

Fecha: 2026-09-19

Tres preguntas a responder: qué features tienen los productos que ya existen,
cómo hostearlo barato, y si el reconocimiento de caras obliga a tener backend.

---

## 1. Benchmark de productos existentes

Productos revisados: Kululu, GuestCam, GUESTPIX, Wedibox, Lense, Pix.wedding,
POV Camera, WedPicsQR, ReplayMyDay, SelfBooth, Our Event Album, Honcho, Memzo,
Picaggo, FotoOwl, Samaro.

### 1.1 Base común (lo tiene el 100%)

| # | Feature | Notas |
|---|---------|-------|
| 1 | QR + link corto, **sin instalar app ni registrarse** | Es el estándar de facto en 2026. Cero fricción. |
| 2 | Upload desde el rollo de cámara, multi-selección | |
| 3 | Captura desde la cámara dentro de la web | `<input capture>` o `getUserMedia` |
| 4 | **Slideshow / photo wall en vivo** que se actualiza solo | Se abre en un browser en la tele o el proyector, sin hardware extra |
| 5 | Galería compartida navegable por los invitados | |
| 6 | Video, además de foto | |
| 7 | Descarga masiva en ZIP para los novios + descarga individual | |
| 8 | Uploads e invitados ilimitados | |
| 9 | Moderación del anfitrión: ocultar / borrar / aprobar antes de que salga | |
| 10 | Branding: nombres, fecha, colores, tipografía, foto de portada, temas | GUESTPIX tiene 20 temas; colores y fuentes propias solo en planes altos |
| 11 | Álbum privado, acceso solo por link/código | |
| 12 | Ventana de retención (12–24 meses) | Es una limitación comercial de ellos, no técnica |

### 1.2 Diferenciadores de engagement

| # | Feature | Quién lo tiene | Valor para nosotros |
|---|---------|----------------|---------------------|
| 13 | Likes / comentarios / reacciones | GUESTPIX, Wedibox | Alto — GUESTPIX dice "2x fotos y 5x videos con features sociales" |
| 14 | Posts de solo texto + captions | Kululu, GUESTPIX | Medio |
| 15 | **Libro de firmas digital**: mensaje escrito, en video y en audio | GUESTPIX, Wedibox | Alto y barato de hacer |
| 16 | **Photo challenges / búsqueda del tesoro** ("foto con el invitado más viejo", "alguien bailando", "el detalle que más te gustó") | Pix, ReplayMyDay, WedPicsQR, PicChase | Alto — es lo que rompe el hielo y llena la pantalla en el cóctel |
| 17 | Álbumes por momento (civil / ceremonia / fiesta / after) | GUESTPIX ("Super Albums"), Wedibox | Medio |
| 18 | Filtros / marcos / estética de cámara descartable | POV Camera, Lense | Medio — muy "de moda" |
| 19 | **Revelado diferido**: las fotos se ven recién después del evento | Lense, POV Camera | Interesante pero choca con la pantalla en vivo |
| 20 | Ranking de quién subió más | varios | Bajo, pero divertido en la pantalla |
| 21 | El fotógrafo profesional sube en tiempo real al mismo álbum | Honcho | Medio — depende del fotógrafo de Lu y Seba |

### 1.3 La feature de IA

| # | Feature | Quién lo tiene | Precio de ellos |
|---|---------|----------------|-----------------|
| 22 | **Reconocimiento facial: "encontrá todas tus fotos" con una selfie** | GuestCam (MagicFind), Memzo, Honcho, Picaggo, FotoOwl, Samaro | MagicFind es un **add-on de USD 45** sobre cualquier plan de GuestCam |

Memzo declara 99.3% de precisión, funcionando con fotos movidas, grupales
grandes y caras de perfil. Es el diferenciador premium del mercado hoy.

### 1.4 Logística

| # | Feature |
|---|---------|
| 23 | Plantillas imprimibles del QR (GUESTPIX da 180+ templates de Canva para las tarjetas de mesa) |
| 24 | Soporte multi-día (civil el viernes, fiesta el sábado) |
| 25 | Invitación digital + RSVP |
| 26 | Multi-idioma |

### 1.5 Precios de referencia (build vs buy)

| Producto | Precio |
|----------|--------|
| Kululu | Free + USD 39–99 |
| Our Event Album | USD 39 one-time |
| GuestCam | desde USD 49/evento (+ USD 45 el reconocimiento facial) |
| Wedibox | Free (50 uploads) + USD 49 |
| WedPicsQR | USD 29.99–39.99 |
| SelfBooth | AUD 55 (AUD 77 con slideshow) |

Comprarlo sale ~USD 50–100. Lo nuestro va a salir ~USD 0–15. La diferencia real
no es la plata: es que podemos hacerlo con los nombres, la estética y las
cargadas internas de Lu y Seba, y sin límites de retención.

---

## 2. Reconocimiento de caras: cómo hacerlo sin backend

La conclusión importante: **se puede hacer 100% en el browser**, así que no
justifica levantar un backend.

### 2.1 Cómo funciona

1. Detectar caras en la foto.
2. Convertir cada cara en un *embedding*: un vector de 512 números.
3. Dos caras son la misma persona si sus vectores están cerca (similitud coseno).
4. Guardar los vectores en Postgres con `pgvector` y consultar por vecino más cercano.

### 2.2 Librerías que corren en el browser

| Librería | Modelo | Tamaño | Precisión LFW | Licencia | Estado |
|----------|--------|--------|---------------|----------|--------|
| **FaceX** (`facex-engine/facex`) | MobileFaceNet + ArcFace, WASM/ONNX | 0.8 / 1.8 / 3.9 / 8.4 MB según variante; ~7 MB el bundle WASM entero | 95.6% (nano) → **99.07% (xs)** | Apache 2.0 | Activo, 2026 |
| `vladmandic/face-api` | TFJS, 128-dim | ~6 MB | ~99.38% declarado | MIT | Fork mantenido del original |
| `justadudewhohacks/face-api.js` | TFJS | ~6 MB | 99.38% declarado | MIT | **Sin mantenimiento** |
| MediaPipe Face Detector | tasks-vision | chico | — | Apache 2.0 | Solo **detecta**, no identifica |

**Recomendado: FaceX.** Da embeddings de 512 dims L2-normalizados, ~7 ms por cara
en WASM, ~100 ms de arranque en frío, y trae detección + anti-spoof en el mismo
paquete. Umbral: similitud coseno > 0.3 = misma persona.

MediaPipe queda descartado para esto: detecta caras pero no las identifica.

### 2.3 Dos UX posibles

**A. Selfie de enrolamiento (lo que vende el mercado).** El invitado se saca una
selfie una vez, generamos su embedding, y buscamos por vecino más cercano contra
todas las caras del álbum. Simple, explícito, y el consentimiento es obvio.

**B. Clustering automático de caras.** Agrupamos todas las caras detectadas sin
que nadie haga nada y mostramos una grilla de "personas detectadas"; tocás una
cara y ves todas sus fotos. Más mágico, funciona retroactivamente y no obliga a
nadie a sacarse una selfie. Más código (hay que clusterizar) y menos control
sobre quién aparece listado.

Se pueden combinar: clustering automático de fondo + "esta soy yo" para nombrar
el cluster con el nombre del invitado que ya tenemos de la lista.

### 2.4 El agujero: quién procesa las fotos

Si el embedding se calcula en el browser del que sube, las fotos de alguien que
cerró la pestaña a mitad de camino quedan sin procesar.

Solución: un "modo barrendero" que corre en la laptop/tablet que maneja la
pantalla del salón. Esa pestaña está abierta toda la noche igual: que levante
las fotos sin procesar, les calcule los embeddings y los guarde. Cero
infraestructura adicional.

### 2.5 Privacidad

Los embeddings faciales son dato biométrico (Ley 25.326 en Argentina). Puntos
prácticos:

- Todo el procesamiento es on-device: la foto nunca se manda a un servicio de terceros.
- Poner un aviso claro al entrar y un opt-out ("no quiero que me identifiquen").
- Borrar los embeddings cuando se cierre el álbum.

---

## 3. Hosting

### 3.1 Cuánto pesa esto realmente

Un casamiento de ~150 invitados genera entre **5.000 y 12.000 fotos** de
invitados (33–80 por invitado).

| Escenario | Peso por foto | Total |
|-----------|---------------|-------|
| Solo versión web (2048px, JPEG 85) | ~1 MB | **5–12 GB** |
| Originales del celular | 4–8 MB | 20–96 GB |
| Con videos | +mucho | imposible de estimar |

**Esto mata el free tier de Supabase al instante** (1 GB de storage).

### 3.2 Comparativa

| | Supabase Free | Supabase Pro | Cloudflare (R2 + Pages + Workers) |
|---|---|---|---|
| Storage archivos | **1 GB** | 100 GB | **10 GB gratis**, después USD 0.015/GB-mes |
| Egress de archivos | 5 GB | 250 GB, después USD 0.09/GB | **CERO. Siempre.** |
| Base de datos | 500 MB | 8 GB | D1: 5 GB gratis |
| Realtime | 200 conexiones, 2M mensajes/mes | 500 conexiones | Durable Objects + WebSockets (100k req/día gratis) |
| Compute | 500k edge functions | — | Workers 100k req/día gratis; USD 5/mes el plan pago |
| Frontend | — | — | Pages gratis, ancho de banda ilimitado |
| Costo del evento | USD 0 (pero no entra) | **USD 25/mes × 2 = USD 50** | **~USD 0–2** |

Puntos finos:

- **Supabase Free pausa el proyecto tras 1 semana de inactividad.** Si lo dejamos
  quieto entre que lo terminamos y el casamiento, hay que despertarlo. Riesgo real.
- **R2 servido por `r2.dev` está rate-limited y Cloudflare dice explícitamente que
  no es para producción.** Hay que conectar un dominio propio al bucket. O sea:
  el dominio (~USD 10/año) deja de ser opcional. Igual queríamos uno lindo.
- El egress es lo que importa acá: en la fiesta, 150 personas mirando la galería
  descargan muchísimo más de lo que suben. Supabase cobra egress, R2 no.
- Alguien documentó públicamente haber ahorrado USD 300/año migrando Supabase
  Storage → R2 por exactamente este motivo.

### 3.3 Recomendación: híbrido

```
Frontend        →  Cloudflare Pages (estático, gratis)
Fotos/videos    →  Cloudflare R2 + dominio propio (egress cero)
Metadata        →  Supabase Postgres FREE  (filas de fotos, invitados, likes)
Vectores caras  →  Supabase pgvector       (~2 KB por cara; 20k caras = 40 MB, entra)
Tiempo real     →  Supabase Realtime       (la pantalla se suscribe a INSERTs)
"Backend"       →  1 Worker de ~80 líneas
```

Lo bueno del híbrido: la parte pesada (bytes de fotos) va a donde es gratis, y la
parte liviana (metadata, realtime, vectores) va a donde el SDK de JS te resuelve
todo en dos líneas. Supabase Free alcanza de sobra porque nunca guarda una foto.

**El único "backend" son ~80 líneas en un Worker** que hacen dos cosas:

1. Validar nombre/DNI contra la lista de invitados y devolver un JWT firmado con
   el secreto de Supabase, que RLS después respeta.
2. Firmar URLs pre-firmadas para que el celular suba directo a R2 sin pasar por
   ningún servidor nuestro.

Eso es todo. No hay servidor procesando imágenes, ni colas, ni nada.

### 3.4 Alternativa de un solo proveedor

Si preferís no mezclar: **todo Cloudflare** (Pages + R2 + D1 + Durable Objects
para el realtime). Sale más barato todavía y es un solo dashboard, pero hay que
escribir a mano el realtime (WebSockets sobre Durable Objects) y el pgvector no
existe — la búsqueda por similitud habría que hacerla en JS sobre los vectores
traídos del D1. Con 20k caras es perfectamente viable (una pasada de producto
punto sobre 20k vectores de 512 floats son milisegundos), pero es más código.

---

## 4. Autenticación por lista de invitados

Tal como lo pediste: nombre o número de documento, sin passwords.

Flujo propuesto:

1. El invitado escanea el QR y cae en `/entrar`.
2. Escribe su nombre; autocompletado difuso contra la lista de invitados
   (tolerante a acentos, mayúsculas y typos). Si hay ambigüedad (dos "Martín
   González"), pedimos los últimos 4 dígitos del DNI.
3. El Worker valida contra la lista y devuelve un JWT firmado con el secreto de
   Supabase. Se guarda en `localStorage`. No vuelve a pedir nada nunca más.
4. RLS en Postgres usa el claim `guest_id` del JWT: cada foto queda atribuida a
   quien la subió, y los novios tienen un claim `host` que habilita moderar.

Ventajas: sabemos quién subió cada foto (útil para el libro de firmas y para el
ranking), y podemos pre-cargar el nombre en los mensajes.

Detalle importante: hay que guardar el DNI **hasheado**, no en claro. Y contemplar
al invitado que no está en la lista (el plus de último momento) con un modo
"soy invitado de X" que el anfitrión aprueba desde el celular.

---

## 5. Riesgos prácticos (lo que rompe estas apps en la fiesta)

| Riesgo | Mitigación |
|--------|-----------|
| **El wifi del salón se satura** | Bajar la foto en el celular antes de subir: lado mayor 2048 px, JPEG 85 → ~1 MB en vez de 4–8 MB. Es lo que hace que la subida sea instantánea. |
| **Sin señal en el salón** | Cola offline: IndexedDB + Service Worker + Background Sync. La foto se encola y sube sola cuando vuelve la conexión. El invitado no se entera. |
| **HEIC de iPhone** | Safari decodifica HEIC nativo: `drawImage` a un canvas + `toBlob('image/jpeg')` y listo, sin librerías. Fallback a `heic2any` (WASM) para el resto. Ojo que Safari 17+ a veces convierte PNG/JPG **a** HEIC al seleccionar. |
| **Se cuelga la pantalla del salón** | La pantalla cachea las últimas N fotos localmente, reconecta sola, y nunca muestra pantalla en blanco. Probarla desconectando el wifi a propósito. |
| **Alguien sube algo subido de tono a las 4 AM** | Botón de ocultar accesible en dos toques desde el celular del anfitrión. Opcionalmente, cola de aprobación solo para lo que va a la pantalla (la galería queda abierta). |
| **Se pierden los originales** | Subida en dos fases: primero la versión web (aparece en la pantalla en segundos), después el original en background. R2 con egress cero hace que guardar las dos versiones sea irrelevante en costo. |
| **Supabase Free pausado** | Chequear el proyecto la semana previa. Poner un recordatorio. |
| **El QR no se lee** | Probar el QR impreso, con la luz del salón, desde la distancia de la mesa. Poner el link corto escrito abajo del QR. |

---

## 6. Diseño

Pedido: "Boda Lu y Seba", personalizado.

Decisiones de diseño a tomar con vos (no las asumo):

- Nombre/dominio: `luyseba.com`, `boda-lu-seba.com`, `luyseba.fotos`, etc.
- Paleta y tipografía: ideal si hay invitación o papelería del casamiento para
  matchear. Si no, propongo 2-3 direcciones visuales.
- La pantalla del salón es el objeto de diseño más importante: se va a proyectar
  grande toda la noche. Tiene que verse bien de lejos, tener un QR permanente en
  una esquina para que la gente se sume, y aguantar fotos verticales y
  horizontales sin que quede feo.

---

## 7. Propuesta de alcance

### MVP (lo que no puede faltar)
1. QR + link, sin instalar nada, sin registro
2. Login por nombre/DNI contra lista de invitados
3. Subir del rollo (multi-selección) + sacar foto desde la web
4. Compresión en el celular + cola offline
5. Galería en vivo
6. **Pantalla del salón** con slideshow en tiempo real + QR permanente
7. Moderación en dos toques desde el celular del anfitrión
8. Descarga total en ZIP para los novios
9. Branding "Lu y Seba"

### Segunda tanda (alto valor, bajo costo)
10. Likes
11. Libro de firmas (texto + audio + video)
12. Photo challenges con prompts
13. Álbumes por momento
14. Ranking de quién subió más, en la pantalla

### Tercera tanda (la feature estrella)
15. Reconocimiento facial: "mostrame todas mis fotos"

---

## Fuentes

- https://www.kululu.com/wedding-photo-sharing-app
- https://guestpix.com/weddings/
- https://guestcam.co/photo-sharing/weddings
- https://guestcam.co/photo-sharing/magicfind
- https://oureventalbum.com/best/best-live-slideshow-wedding-apps
- https://thehoncho.app/weddings/
- https://memzo.ai/share-wedding-photos
- https://picaggo.com/blog/ai-face-recognition-wedding-photos
- https://fotoowl.ai/
- https://findme.photo/blog/wedding-photo-selfie-search-tools-compared
- https://www.pix.wedding/wedding-photo-scavenger-hunt
- https://github.com/facex-engine/facex
- https://github.com/vladmandic/face-api
- https://developers.google.com/edge/mediapipe/solutions/vision/face_detector/web_js
- https://supabase.com/pricing
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/r2/buckets/public-buckets/
- https://developers.cloudflare.com/r2/platform/limits
- https://www.buildmvpfast.com/compare/supabase-vs-r2
- https://medium.com/@vishalsharma05052002/how-i-saved-300-year-by-migrating-from-supabase-storage-to-cloudflare-r2-f503d57b0732
- https://www.smashingmagazine.com/2025/04/building-offline-friendly-image-upload-system/
- https://lirantal.com/blog/cloudflare-r2-presigned-url-uploads-hono
- https://supabase.com/docs/guides/storage/security/access-control
