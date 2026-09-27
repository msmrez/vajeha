import type { Lang, Placeholder } from '../data/types'
import { useBlobUrl, useMediaUrl } from '../state/media'

interface CardFaceProps {
  readonly imageId: string | null
  readonly imageBlob?: Blob | null
  readonly placeholder: Placeholder | null
  readonly label: string
  readonly labelLang: Lang
  readonly showLabel: boolean
  /** Dim the label: it is the other language's word, shown because this language has none. */
  readonly isFallback?: boolean
  /** Parent views: the other language's label under the main one. */
  readonly secondary?: { readonly text: string; readonly lang: Lang } | null
}

/** The printed-photo look shared by the child board, the parent grid and the editor preview. */
export function CardFace({
  imageId,
  imageBlob = null,
  placeholder,
  label,
  labelLang,
  showLabel,
  isFallback = false,
  secondary = null,
}: CardFaceProps) {
  const storedUrl = useMediaUrl(imageBlob ? null : imageId)
  const blobUrl = useBlobUrl(imageBlob)
  const src = blobUrl ?? storedUrl

  return (
    <>
      <span className="card-photo" data-tone={!src ? (placeholder?.tone ?? 'blank') : undefined}>
        {src ? (
          <img src={src} alt="" draggable={false} />
        ) : placeholder ? (
          <span className="card-emoji" aria-hidden="true">
            {placeholder.emoji}
          </span>
        ) : label ? (
          <span className="card-initial" lang={labelLang} aria-hidden="true">
            {[...label.trim()][0]}
          </span>
        ) : null}
      </span>
      {showLabel && label ? (
        <span
          className="card-label"
          translate="no"
          data-fallback={isFallback || undefined}
          lang={labelLang}
          dir={labelLang === 'fa' ? 'rtl' : 'ltr'}
        >
          {label}
        </span>
      ) : null}
      {secondary?.text ? (
        <span className="card-label-2" translate="no" lang={secondary.lang} dir={secondary.lang === 'fa' ? 'rtl' : 'ltr'}>
          {secondary.text}
        </span>
      ) : null}
    </>
  )
}
