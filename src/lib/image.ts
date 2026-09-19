import { event } from '../../event.config'
import type { MediaKind } from './database.types'

export interface ProcessedMedia {
  kind: MediaKind
  /** What guests see and what reaches the projector. Kept near 1 MB. */
  web: { blob: Blob; contentType: string }
  /** Uploaded afterwards, off the critical path. Null when `web` already is the original. */
  original: { blob: Blob; contentType: string } | null
  width: number
  height: number
  takenAt: string
}

const ALREADY_SMALL_BYTES = 1_500_000

export async function processFile(file: File): Promise<ProcessedMedia> {
  const takenAt = new Date(file.lastModified).toISOString()

  if (file.type.startsWith('video/')) {
    const { width, height } = await videoDimensions(file)
    return {
      kind: 'video',
      web: { blob: file, contentType: file.type },
      original: null,
      width,
      height,
      takenAt,
    }
  }

  const bitmap = await decode(file)
  try {
    const scale = Math.min(1, event.upload.maxEdgePx / Math.max(bitmap.width, bitmap.height))

    if (scale === 1 && file.type === 'image/jpeg' && file.size < ALREADY_SMALL_BYTES) {
      return {
        kind: 'photo',
        web: { blob: file, contentType: 'image/jpeg' },
        original: null,
        width: bitmap.width,
        height: bitmap.height,
        takenAt,
      }
    }

    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')
    if (!context) throw new Error('El navegador no pudo preparar la imagen')
    context.drawImage(bitmap, 0, 0, width, height)

    const web = await toJpeg(canvas)
    return {
      kind: 'photo',
      web: { blob: web, contentType: 'image/jpeg' },
      original: web.size < file.size ? { blob: file, contentType: file.type } : null,
      width,
      height,
      takenAt,
    }
  } finally {
    bitmap.close()
  }
}

/**
 * `imageOrientation: 'from-image'` is what keeps iPhone portrait shots upright,
 * and on Safari this path also decodes HEIC through the system decoder.
 */
async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return await decodeViaElement(file)
  }
}

function decodeViaElement(file: File): Promise<ImageBitmap> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      createImageBitmap(image).then(resolve, reject).finally(() => URL.revokeObjectURL(url))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No pudimos leer esa imagen'))
    }
    image.src = url
  })
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No pudimos comprimir la imagen'))),
      'image/jpeg',
      event.upload.jpegQuality,
    )
  })
}

function videoDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve({ width: video.videoWidth, height: video.videoHeight })
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No pudimos leer ese video'))
    }
    video.src = url
  })
}
