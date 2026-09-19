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

## Puesta en marcha

### 1. Supabase

```bash
supabase link --project-ref <REF>
supabase db push                      # corre supabase/migrations
supabase gen signing-key --algorithm ES256 > signing-key.jwk
```

Importá `signing-key.jwk` en el dashboard (Authentication > JWT Keys > importar
como standby) y después tocá **Rotate key** para activarla. Guardá el archivo:
el Worker firma con esa misma clave.

Copiá la URL del proyecto y la publishable key a `.env`:

```bash
cp .env.example .env
```

### 2. Cloudflare

```bash
wrangler r2 bucket create luliyseba-media
```

En el dashboard de R2, conectá el dominio **luliyseba-media.fernet.cc** al bucket y
habilitá acceso público. Esto no es opcional: el endpoint `r2.dev` está
rate-limited y Cloudflare dice que no es para producción.

El subdominio de media es hermano y no anidado a propósito. El Universal SSL
gratuito cubre `*.fernet.cc` pero **un solo nivel**: `media.luliyseba.fernet.cc`
quedaría sin certificado y necesitaría el Advanced Certificate Manager, que es
pago. `luliyseba-media.fernet.cc` entra en el certificado gratuito.

La app se sirve en **luliyseba.fernet.cc** (un custom domain del proyecto de
Pages).

Cargá los secrets:

```bash
wrangler pages secret put GUEST_CODE        # el que va en el QR de las mesas
wrangler pages secret put HOST_CODE         # el que abre /admin
wrangler pages secret put SIGNING_KEY_JWK   # el contenido de signing-key.jwk
wrangler pages secret put SUPABASE_URL
```

### 3. Desarrollo

```bash
npm install
npm run pages:dev     # frontend + functions, contra el Supabase real
```

Para probar los endpoints en local, poné los mismos valores en `.dev.vars`
(está en `.gitignore`).

### 4. Deploy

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
