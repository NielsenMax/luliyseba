/** iPadOS reports itself as a Mac; the touch points give it away. */
const isAppleTouch =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

/**
 * A photo taken from the app's camera exists only inside the app until it
 * uploads. No web page may write to the phone's photo library, so this hands
 * the copies to whatever the phone offers instead: on an iPhone the share
 * sheet, whose «Guardar imagen» lands them in Fotos; elsewhere a download,
 * which Android galleries show under Descargas.
 *
 * Must run inside the tap that asked for it: the share sheet refuses to open
 * after an await. Resolves false when the guest closes the sheet unsaved.
 */
export async function keepCopies(files: File[]): Promise<boolean> {
  if (isAppleTouch && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files })
      return true
    } catch (refusal) {
      if (refusal instanceof DOMException && refusal.name === 'AbortError') return false
      throw refusal
    }
  }

  files.forEach(download)
  return true
}

function download(file: File, index: number) {
  const extension = file.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg'
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = `luli-y-seba-${Date.now()}-${index + 1}.${extension}`
  link.click()
  // The download reads the blob asynchronously; revoking at once can cancel it.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
