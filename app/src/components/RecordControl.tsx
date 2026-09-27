import { useEffect, useState } from 'react'
import { voicePlayer } from '../audio/player'
import { useRecorder, type Recording } from '../audio/useRecorder'
import { getMedia } from '../data/repo'
import type { LangDraft } from '../data/draft'
import { useI18n } from '../i18n/I18nProvider'
import { formatDuration } from '../i18n/format'
import { Icon } from './Icon'

interface RecordControlProps {
  /** Unique key so this control knows when its own recording is the one playing. */
  readonly playKey: string
  readonly value: LangDraft
  readonly onRecorded: (recording: Recording) => void
  readonly onRemove: () => void
}

function usePlaying(key: string) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => voicePlayer.subscribe((k) => setPlaying(k === key)), [key])
  return playing
}

export function RecordControl({ playKey, value, onRecorded, onRemove }: RecordControlProps) {
  const { t, lang } = useI18n()
  const recorder = useRecorder(onRecorded)
  const playing = usePlaying(playKey)
  const has = value.newAudio !== null || value.audioId !== null
  const duration = value.newAudio?.duration ?? value.audioDuration ?? 0
  const recording = recorder.status === 'recording'

  const play = async () => {
    voicePlayer.unlock()
    if (playing) return voicePlayer.stop()
    if (value.newAudio) return voicePlayer.play(playKey, `draft:${playKey}`, value.newAudio.blob)
    if (!value.audioId) return
    const record = await getMedia(value.audioId)
    if (record) voicePlayer.play(playKey, value.audioId, record.blob)
  }

  const holdHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      voicePlayer.stop()
      // Safety net: a release anywhere ends the take, even if the button re-rendered under the finger.
      const end = () => {
        recorder.stop()
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
      }
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
      void recorder.start()
    },
    onPointerUp: () => recorder.stop(),
    onPointerCancel: () => recorder.stop(),
    onKeyDown: (e: React.KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault()
        void recorder.start()
      }
    },
    onKeyUp: (e: React.KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') recorder.stop()
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }

  const errorText =
    recorder.error === 'blocked'
      ? t('micBlocked')
      : recorder.error === 'unavailable'
        ? t('micUnavailable')
        : recorder.error === 'tooShort'
          ? t('holdLonger')
          : null

  // New take replaces the previous draft recording: forget its decoded buffer.
  useEffect(() => () => voicePlayer.forget(`draft:${playKey}`), [value.newAudio, playKey])

  // Once a take exists, keep this layout while re-recording so the held button never changes under the finger.
  if (has) {
    return (
      <div className="rec rec-done">
        <button
          type="button"
          className="btn btn-play"
          onClick={() => void play()}
          aria-pressed={playing}
          disabled={recording}
        >
          <Icon name={playing ? 'stop' : 'play'} filled />
          <span>{playing ? t('stop') : t('play')}</span>
          <span className="rec-time">{formatDuration(duration, lang)}</span>
        </button>
        <button
          type="button"
          className="btn btn-soft btn-rerecord"
          data-recording={recording || undefined}
          disabled={playing}
          {...holdHandlers}
        >
          {recording ? <span className="rec-dot" aria-hidden="true" /> : <Icon name="redo" />}
          <span>{recording ? formatDuration(recorder.elapsed, lang) : t('recordAgain')}</span>
        </button>
        <button type="button" className="icon-btn" onClick={onRemove} aria-label={t('removeRecording')}>
          <Icon name="trash" />
        </button>
        {errorText ? <p className="rec-error">{errorText}</p> : <p className="rec-tip">{t('holdToRecord')}</p>}
      </div>
    )
  }

  return (
    <div className="rec">
      <button type="button" className="btn-record" data-recording={recording || undefined} {...holdHandlers}>
        <span className="rec-dot" aria-hidden="true" />
        <span>{recording ? t('recording') : t('holdToRecord')}</span>
        {recording ? <span className="rec-time">{formatDuration(recorder.elapsed, lang)}</span> : null}
      </button>
      {errorText ? <p className="rec-error">{errorText}</p> : null}
    </div>
  )
}
