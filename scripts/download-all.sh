#!/usr/bin/env bash
# Pulls every photo out of R2 onto this machine. Run it the morning after.
set -euo pipefail

BUCKET="${R2_BUCKET:-luliyseba-media}"
DESTINATION="${1:-./downloads}"

if ! command -v rclone >/dev/null; then
  echo "Falta rclone. Instalalo con: brew install rclone" >&2
  exit 1
fi

if ! rclone listremotes | grep -q '^luliyseba:'; then
  cat >&2 <<'SETUP'
Falta configurar el remote de R2. Corré:

  rclone config create luliyseba s3 \
    provider=Cloudflare \
    access_key_id=<R2_ACCESS_KEY_ID> \
    secret_access_key=<R2_SECRET_ACCESS_KEY> \
    endpoint=https://<ACCOUNT_ID>.r2.cloudflarestorage.com

Las credenciales se sacan en Cloudflare > R2 > Manage API tokens.
SETUP
  exit 1
fi

echo "Bajando $BUCKET a $DESTINATION"
rclone copy "luliyseba:$BUCKET" "$DESTINATION" --progress --transfers 16

echo
echo "Listo. Originales en $DESTINATION/original, versiones web en $DESTINATION/web"
