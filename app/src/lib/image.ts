export const PHOTO_SIZE = 720
const JPEG_QUALITY = 0.86

export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } finally {
    // Keep the element usable after revoking: decoded pixels stay in memory.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

export interface CropState {
  /** Zoom relative to "cover" fit (1 = image just covers the square). */
  readonly zoom: number
  /** Offset of the image centre from the square centre, in fractions of the square size. */
  readonly x: number
  readonly y: number
}

/** Size of the image, in square units, when shown at the given zoom (cover fit × zoom). */
export function coverSize(imgW: number, imgH: number, zoom: number): { w: number; h: number } {
  const scale = zoom / Math.min(imgW, imgH)
  return { w: imgW * scale, h: imgH * scale }
}

/** Keep the photo covering the whole square — no empty edges. */
export function clampCrop(state: CropState, imgW: number, imgH: number): CropState {
  const zoom = Math.min(4, Math.max(1, state.zoom))
  const { w, h } = coverSize(imgW, imgH, zoom)
  const maxX = (w - 1) / 2
  const maxY = (h - 1) / 2
  return {
    zoom,
    x: Math.min(maxX, Math.max(-maxX, state.x)),
    y: Math.min(maxY, Math.max(-maxY, state.y)),
  }
}

export async function renderCrop(img: HTMLImageElement, state: CropState, size = PHOTO_SIZE): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  const { w, h } = coverSize(img.naturalWidth, img.naturalHeight, state.zoom)
  const drawW = w * size
  const drawH = h * size
  const left = size / 2 + state.x * size - drawW / 2
  const top = size / 2 + state.y * size - drawH / 2
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, left, top, drawW, drawH)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode photo'))), 'image/jpeg', JPEG_QUALITY),
  )
}
