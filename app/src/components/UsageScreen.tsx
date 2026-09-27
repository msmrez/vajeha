import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import * as repo from '../data/repo'
import { displayLabel } from '../data/labels'
import type { Card, Lang, TapEvent } from '../data/types'
import {
  DAY_PARTS,
  USAGE_RANGES,
  rangeStart,
  summarizeUsage,
  type UsageBucket,
  type UsageRange,
  type UsageSummary,
} from '../data/usage'
import { useI18n } from '../i18n/I18nProvider'
import type { StringKey } from '../i18n/strings'
import { useStore } from '../state/AppStore'
import { useMediaUrl } from '../state/media'
import { ConfirmDialog } from './ConfirmDialog'
import { Icon } from './Icon'
import { Segmented } from './Segmented'

const RANGE_LABEL: Record<UsageRange, StringKey> = { week: 'usageWeek', month: 'usageMonth', all: 'usageAll' }
const TOTAL_LABEL: Record<UsageRange, StringKey> = {
  week: 'usageTotalWeek',
  month: 'usageTotalMonth',
  all: 'usageTotalAll',
}

/** fa-IR gives the Persian (solar) calendar and Persian digits, which is what parents read every day. */
const locale = (lang: Lang) => (lang === 'fa' ? 'fa-IR' : 'en-GB')

function useTapCount() {
  const { t, num } = useI18n()
  return (n: number) => (n === 0 ? t('usageNoTaps') : n === 1 ? t('usageTapOne') : t('usageTaps', { n: num(n) }))
}

function bucketName(bucket: UsageBucket, unit: UsageSummary['bucketUnit'], lang: Lang, long: boolean): string {
  const options: Intl.DateTimeFormatOptions =
    unit === 'month'
      ? { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined }
      : long
        ? { weekday: 'long', day: 'numeric', month: 'long' }
        : { day: 'numeric' }
  return new Intl.DateTimeFormat(locale(lang), options).format(bucket.start)
}

/** Columns over time. One series, one hue; the selected column's value is read out below the plot. */
function TimeChart({ summary }: { summary: UsageSummary }) {
  const { t, lang } = useI18n()
  const count = useTapCount()
  const { buckets, bucketUnit } = summary
  const [picked, setPicked] = useState<number | null>(null)
  const selected = picked !== null && picked < buckets.length ? picked : buckets.length - 1
  const max = Math.max(1, ...buckets.map((b) => b.count))
  // Label every column on a week; on longer spans, every 7th column counted back from today.
  const labelEvery = buckets.length <= 12 ? 1 : 7
  const current = buckets[selected]

  return (
    <figure className="usage-chart">
      <div
        className="usage-cols"
        role="group"
        aria-label={t(bucketUnit === 'month' ? 'usageChartLabelMonths' : 'usageChartLabel')}
        style={{ '--n': buckets.length } as CSSProperties}
      >
        {buckets.map((b, i) => {
          const showLabel = (buckets.length - 1 - i) % labelEvery === 0
          return (
            <button
              key={b.start}
              type="button"
              className="usage-col"
              aria-pressed={i === selected}
              aria-label={`${bucketName(b, bucketUnit, lang, true)}: ${count(b.count)}`}
              onClick={() => setPicked(i)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setPicked(i)}
            >
              <span className="usage-col-plot">
                <span
                  className="usage-col-bar"
                  data-zero={b.count === 0 || undefined}
                  style={{ blockSize: `${(b.count / max) * 100}%` }}
                />
              </span>
              <span className="usage-col-label" aria-hidden="true">
                {showLabel ? bucketName(b, bucketUnit, lang, false) : ''}
              </span>
            </button>
          )
        })}
      </div>
      {current ? (
        <figcaption className="usage-readout" aria-live="polite">
          <span>{bucketName(current, bucketUnit, lang, true)}</span>
          <strong>{count(current.count)}</strong>
        </figcaption>
      ) : null}
    </figure>
  )
}

function Meter({ value, max }: { value: number; max: number }) {
  return (
    <span className="usage-meter" aria-hidden="true">
      <span style={{ inlineSize: `${max ? (value / max) * 100 : 0}%` }} data-zero={value === 0 || undefined} />
    </span>
  )
}

function Thumb({ card }: { card: Card }) {
  const url = useMediaUrl(card.imageId)
  return (
    <span className="usage-thumb" data-tone={!url ? (card.placeholder?.tone ?? 'blank') : undefined} aria-hidden="true">
      {url ? <img src={url} alt="" draggable={false} /> : card.placeholder ? card.placeholder.emoji : null}
    </span>
  )
}

function CardRow({ card, taps, max, boardName }: { card: Card; taps: number; max: number; boardName: string | null }) {
  const { lang } = useI18n()
  const count = useTapCount()
  const label = displayLabel(card.content, lang)
  return (
    <li className="usage-card">
      <Thumb card={card} />
      <span className="usage-card-main">
        <span className="usage-card-name">
          <span lang={label.lang} dir="auto">
            {label.text || '—'}
          </span>
          {boardName ? <small>{boardName}</small> : null}
        </span>
        <Meter value={taps} max={max} />
      </span>
      <span className="usage-card-count">{count(taps)}</span>
    </li>
  )
}

export function UsageScreen({ onBack }: { onBack: () => void }) {
  const { t, lang, num } = useI18n()
  const store = useStore()
  const [range, setRange] = useState<UsageRange>('week')
  const [taps, setTaps] = useState<readonly TapEvent[] | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let alive = true
    repo
      .listTaps(rangeStart(range, now))
      .then((list) => alive && setTaps(list))
      .catch((error: unknown) => {
        console.warn('[vajeha] could not read the usage log', error)
        if (alive) setTaps([])
      })
    return () => {
      alive = false
    }
  }, [range, now])

  const summary = useMemo(() => (taps ? summarizeUsage(taps, range, now) : null), [taps, range, now])

  // Board order, then card order: ties in the ranking keep the parent's layout.
  const ordered = useMemo(() => store.boards.flatMap((b) => store.cardsOf(b.id)), [store])
  const boardName = (card: Card) => {
    if (store.boards.length < 2) return null
    const board = store.boards.find((b) => b.id === card.boardId)
    return board ? board.name[lang] || board.name[lang === 'fa' ? 'en' : 'fa'] : null
  }

  const used = summary ? ordered.filter((c) => (summary.perCard.get(c.id) ?? 0) > 0) : []
  used.sort((a, b) => (summary?.perCard.get(b.id) ?? 0) - (summary?.perCard.get(a.id) ?? 0))
  const unused = summary ? ordered.filter((c) => c.active && !summary.perCard.has(c.id)) : []
  const maxCard = used.length ? (summary?.perCard.get(used[0].id) ?? 0) : 0
  const maxPart = summary ? Math.max(...DAY_PARTS.map((p) => summary.dayParts[p])) : 0

  const clear = async () => {
    setConfirmClear(false)
    await repo.clearTaps()
    setTaps([])
    setNotice(t('usageCleared'))
    window.setTimeout(() => setNotice(null), 2600)
  }

  return (
    <div className="parent-screen usage">
      <header className="parent-top">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <Icon name="back" />
          <span>{t('back')}</span>
        </button>
      </header>
      <h1 className="parent-title">{t('usageTitle')}</h1>

      <Segmented<UsageRange>
        label={t('usageRange')}
        value={range}
        options={USAGE_RANGES.map((r) => ({ value: r, label: t(RANGE_LABEL[r]) }))}
        onChange={setRange}
      />

      {!store.settings.usageLog ? (
        <p className="usage-note" role="status">
          {t('usageOff')}
        </p>
      ) : null}

      {summary ? (
        <>
          <section className="usage-hero" aria-label={t(TOTAL_LABEL[range])}>
            <p className="usage-hero-value">{num(summary.total)}</p>
            <p className="usage-hero-label">{t(TOTAL_LABEL[range])}</p>
            <dl className="usage-kpis">
              <div>
                <dt>{t('usageDays')}</dt>
                <dd>{num(summary.activeDays)}</dd>
              </div>
              <div>
                <dt>{t('usageCards')}</dt>
                <dd>{num(summary.perCard.size)}</dd>
              </div>
            </dl>
          </section>

          {summary.total === 0 ? (
            <p className="usage-empty">{t('usageEmpty')}</p>
          ) : (
            <>
              <section className="usage-section">
                <h2>{t(summary.bucketUnit === 'month' ? 'usagePerMonth' : 'usagePerDay')}</h2>
                <TimeChart key={range} summary={summary} />
              </section>

              <section className="usage-section">
                <h2>{t('usageByCard')}</h2>
                <ol className="usage-cards">
                  {used.map((c) => (
                    <CardRow
                      key={c.id}
                      card={c}
                      taps={summary.perCard.get(c.id) ?? 0}
                      max={maxCard}
                      boardName={boardName(c)}
                    />
                  ))}
                </ol>
              </section>

              <section className="usage-section">
                <h2>{t('usageTimeOfDay')}</h2>
                <ul className="usage-parts">
                  {DAY_PARTS.map((p) => (
                    <li key={p}>
                      <span>{t(p)}</span>
                      <Meter value={summary.dayParts[p]} max={maxPart} />
                      <span className="usage-card-count">{num(summary.dayParts[p])}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {unused.length > 0 && summary.total > 0 ? (
            <section className="usage-section">
              <h2>{t('usageNotUsed')}</h2>
              <ul className="usage-unused">
                {unused.map((c) => {
                  const label = displayLabel(c.content, lang)
                  return (
                    <li key={c.id}>
                      <Thumb card={c} />
                      <span lang={label.lang} dir="auto">
                        {label.text || '—'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <div className="usage-loading" aria-busy="true" />
      )}

      <section className="usage-section usage-foot">
        <p className="privacy">{t('usagePrivacy')}</p>
        <button type="button" className="btn btn-danger-ghost" onClick={() => setConfirmClear(true)}>
          <Icon name="trash" />
          <span>{t('usageClear')}</span>
        </button>
      </section>

      {notice ? (
        <div className="toast" role="status">
          {notice}
        </div>
      ) : null}

      {confirmClear ? (
        <ConfirmDialog
          title={t('usageClear')}
          body={t('usageClearConfirm')}
          onDismiss={() => setConfirmClear(false)}
          actions={[
            { label: t('usageClear'), tone: 'danger', onClick: () => void clear() },
            { label: t('cancel'), tone: 'ghost', onClick: () => setConfirmClear(false) },
          ]}
        />
      ) : null}
    </div>
  )
}
