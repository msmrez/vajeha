import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider'
import { useModal } from '../lib/modal'
import { useBlobUrl } from '../state/media'
import { clampCrop, coverSize, loadImage, renderCrop, type CropState } from '../lib/image'

interface PhotoCropperProps {
  readonly file: Blob
  readonly onDone: (blob: Blob) => void
  readonly onCancel: () => void
}

const START: CropState = { zoom: 1, x: 0, y: 0 }

/** Square crop: drag to position, pinch or slider to zoom. */
export function PhotoCropper({ file, onDone, onCancel }: PhotoCropperProps) {
  const { t } = useI18n()
  const displayUrl = useBlobUrl(file)
  const dialog = useModal<HTMLDivElement>()
  const cancel = useRef(onCancel)
  useEffect(() => {
    cancel.current = onCancel
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancel.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [crop, setCrop] = useState<CropState>(START)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const frameRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null)

  useEffect(() => {
    let alive = true
    loadImage(file)
      .then((i) => alive && setImg(i))
      .catch((error: unknown) => {
        console.warn('[vajeha] could not read photo', error)
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [file])

  const update = (next: CropState) => {
    if (img) setCrop(clampCrop(next, img.naturalWidth, img.naturalHeight))
  }

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinchStart.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: crop.zoom }
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    const frame = frameRef.current
    if (!prev || !frame) return
    const size = frame.clientWidth
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      update({ ...crop, zoom: pinchStart.current.zoom * (dist / pinchStart.current.dist) })
      return
    }
    // Screen deltas are physical, so this feels identical in RTL and LTR.
    update({ ...crop, x: crop.x + (e.clientX - prev.x) / size, y: crop.y + (e.clientY - prev.y) / size })
  }

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinchStart.current = null
  }

  const confirm = async () => {
    if (!img) return
    setBusy(true)
    try {
      onDone(await renderCrop(img, crop))
    } catch (error) {
      console.error('[vajeha] crop failed', error)
      setFailed(true)
      setBusy(false)
    }
  }

  const size = img ? coverSize(img.naturalWidth, img.naturalHeight, crop.zoom) : { w: 1, h: 1 }

  return (
    <div ref={dialog} className="overlay" role="dialog" aria-modal="true" aria-labelledby="crop-title">
      <div className="panel crop-panel">
        <h2 id="crop-title">{t('cropTitle')}</h2>
        <div
          ref={frameRef}
          className="crop-frame"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(e) => update({ ...crop, zoom: crop.zoom * (e.deltaY < 0 ? 1.08 : 0.92) })}
        >
          {img && displayUrl ? (
            <img
              src={displayUrl}
              alt=""
              draggable={false}
              style={{
                width: `${size.w * 100}%`,
                height: `${size.h * 100}%`,
                left: `${(0.5 + crop.x - size.w / 2) * 100}%`,
                top: `${(0.5 + crop.y - size.h / 2) * 100}%`,
              }}
            />
          ) : null}
          {failed ? <p className="crop-failed">{t('somethingWrong')}</p> : null}
        </div>
        <p className="hint">{t('cropHint')}</p>
        <label className="zoom-row">
          <span>{t('zoom')}</span>
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={crop.zoom}
            onChange={(e) => update({ ...crop, zoom: Number(e.target.value) })}
          />
        </label>
        <div className="row-end">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {t('cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void confirm()} disabled={!img || busy}>
            {t('usePhoto')}
          </button>
        </div>
      </div>
    </div>
  )
}
