import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'

/** Bordó on cream so the printed square reads as one more stamp on the table
 *  card rather than a sticker from another design. */
const INK = { dark: '#64252E', light: '#F4EFE6' }

/** The projector and the console are both opened with the link guests scan, so
 *  the code is never stored anywhere: it is read back out of the address bar. */
export function useJoinQr() {
  const [dataUrl, setDataUrl] = useState<string | null>(null)

  const joinUrl = useMemo(() => {
    const code = new URLSearchParams(location.hash.replace(/^#/, '')).get('c')
    return code ? `${location.origin}/#c=${encodeURIComponent(code)}` : null
  }, [])

  useEffect(() => {
    if (!joinUrl) return
    void QRCode.toDataURL(joinUrl, { margin: 1, color: INK, width: 1024 }).then(setDataUrl)
  }, [joinUrl])

  return { dataUrl, joinUrl }
}
