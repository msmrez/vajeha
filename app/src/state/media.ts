import { useEffect, useState } from 'react'
import { getMedia } from '../data/repo'

/** Object URLs for stored photos, created once and shared by every component. */
const urls = new Map<string, string>()
const inflight = new Map<string, Promise<string | null>>()

export function mediaUrl(id: string): Promise<string | null> {
  const cached = urls.get(id)
  if (cached) return Promise.resolve(cached)
  const pending = inflight.get(id)
  if (pending) return pending
  const job = getMedia(id)
    .then((record) => {
      if (!record) return null
      const url = URL.createObjectURL(record.blob)
      urls.set(id, url)
      return url
    })
    .catch((error: unknown) => {
      console.warn('[vajeha] could not load media', id, error)
      return null
    })
    .finally(() => inflight.delete(id))
  inflight.set(id, job)
  return job
}

export function peekMediaUrl(id: string | null): string | null {
  return id ? (urls.get(id) ?? null) : null
}

export function releaseMedia(ids: readonly string[]) {
  ids.forEach((id) => {
    const url = urls.get(id)
    if (url) URL.revokeObjectURL(url)
    urls.delete(id)
  })
}

export function releaseAllMedia() {
  releaseMedia([...urls.keys()])
}

export function useMediaUrl(id: string | null): string | null {
  // The loaded URL remembers which id it belongs to, so a new id never shows the previous photo.
  const [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let alive = true
    void mediaUrl(id).then((url) => {
      if (alive) setLoaded({ id, url })
    })
    return () => {
      alive = false
    }
  }, [id])
  if (!id) return null
  return loaded?.id === id ? loaded.url : peekMediaUrl(id)
}

/** Preview URL for an in-memory blob (e.g. a freshly cropped photo not yet saved). */
export function useBlobUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}
