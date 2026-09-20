# Luli y Seba

Webapp de fotos en vivo para el casamiento. Los invitados escanean el QR de la
mesa, sacan fotos, y aparecen al instante en la pantalla del salón.

Sin instalar nada, sin cuentas, sin contraseñas.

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
| `/#c=CODIGO` | invitados | entrar, ver la galería, subir fotos |
| `/screen#c=CODIGO` | el salón | slideshow a pantalla completa con el QR |
| `/admin` | los novios | moderar, borrar, controlar la pantalla |

## Estado del aprovisionamiento

| Recurso | Estado |
|---|---|
| Proyecto Supabase `boda-luliyseba` (`hdqxikptsiezbuvzogte`) | listo, region `sa-east-1` |
| Migraciones `0001` y `0002` | aplicadas |
| RLS verificado contra `anon` | sin token no se lee ni se escribe nada |
| Bucket R2 `luliyseba-media` | creado |
| Proyecto Pages `luliyseba` | desplegado en luliyseba.pages.dev |
| Secrets `SUPABASE_URL`, `SIGNING_KEY_JWK` | cargados |
| Secrets `GUEST_CODE`, `HOST_CODE` | cargados (provisorios, cambiar) |
| Repo | github.com/NielsenMax/luliyseba (privado) |
| Clave de firma importada en Supabase | **falta — bloquea todo el auth** |
| Dominio `luliyseba-media.fernet.cc` → R2 | conectado y sirviendo |
| Dominio `luliyseba.fernet.cc` → Pages | **falta (solo por dashboard)** |

## Puesta en marcha

### 1. Importar la clave de firma en Supabase

Es el paso que desbloquea todo el auth. La clave ya está generada en
`signing-key.jwk` (ignorada por git) y cargada como secret del Worker; falta
que Supabase la conozca para poder verificar los tokens que firma `/api/join`.

1. Dashboard → Settings → **JWT signing keys**.
2. Importar `signing-key.jwk` como **standby key**.
3. **Rotate key** para activarla.

Después de rotar, **esperá 20 minutos antes de probar**. El endpoint JWKS se
cachea 10 minutos en el edge de Supabase, así que los tokens recién firmados
van a ser rechazados hasta que el cache expire. No dejes este paso para el día
de la fiesta.

### 2. Los dos códigos

```bash
wrangler pages secret put GUEST_CODE --project-name luliyseba   # va en el QR de las mesas
wrangler pages secret put HOST_CODE  --project-name luliyseba   # abre /admin
```

Que sean distintos y que el de anfitrión no se pueda adivinar desde el de invitado.

### 3. Dominios

En R2 → `luliyseba-media` → Settings, conectá **luliyseba-media.fernet.cc** y
habilitá acceso público. No es opcional: el endpoint `r2.dev` está rate-limited
y Cloudflare dice que no es para producción.

En Pages → `luliyseba` → Custom domains, agregá **luliyseba.fernet.cc**.

El subdominio de media es hermano y no anidado a propósito. El Universal SSL
gratuito cubre `*.fernet.cc` pero **un solo nivel**: `media.luliyseba.fernet.cc`
quedaría sin certificado y necesitaría el Advanced Certificate Manager, que es
pago.

### 4. Desarrollo

```bash
npm install
npm run pages:dev     # frontend + functions, contra el Supabase real
```

Para probar los endpoints en local, poné los mismos valores en `.dev.vars`
(está en `.gitignore`).

### 5. Deploy

```bash
npm run build
wrangler pages deploy dist
```

## La noche de la fiesta

- Abrí `luliyseba.fernet.cc/screen#c=CODIGO` en la máquina del proyector, en pantalla
  completa. Dejá la pestaña abierta: si se corta el wifi se recupera sola.
- Tené `/admin` abierto en el celular. Ocultar una foto son dos toques.
- Borrar manda a la papelera y desaparece al instante de todos lados. Los
  archivos recién se van para siempre cuando vaciás la papelera.

## El día después

```bash
npm run download-all
```

Baja todo de R2 (originales y versiones web) a `./downloads`. Necesita `rclone`;
el script te dice cómo configurarlo.

## Decisiones que conviene conocer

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
