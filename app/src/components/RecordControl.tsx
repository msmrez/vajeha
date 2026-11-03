import { useEffect, useSyncExternalStore } from 'react'
import { voicePlayer } from '../audio/player'
import { isIos } from '../audio/session'
import { usePressToRecord } from '../audio/usePressToRecord'
import { useRecorder, type Recording, type RecorderError } from '../audio/useRecorder'
import { getMedia } from '../data/repo'
import type { LangDraft } from '../data/draft'
import { useI18n } from '../i18n/I18nProvider'
import type { StringKey } from '../i18n/strings'
import { formatDuration } from '../i18n/format'
import { Icon } from './Icon'

interface RecordControlProps {
  /** Unique key so this control knows when its own recording is the one playing. */
  readonly playKey: string
  readonly value: LangDraft
  readonly onRecorded: (recording: Recording) => void
  readonly onRemove: () => void
}

const ERROR_TEXT: Record<Exclude<RecorderError, null>, StringKey> = {
  blocked: 'micBlocked',
  busy: 'micBusy',
  openInSafari: 'micOpenInSafari',
  unavailable: 'micUnavailable',
  ready: 'micReady',
  tooShort: 'holdLonger',
}

function usePlaying(key: string) {
  return useSyncExternalStore(voicePlayer.subscribe, () => voicePlayer.playingKey() === key, () => false)
}

export function RecordControl({ playKey, value, onRecorded, onRemove }: RecordControlProps) {
  const { t, lang } = useI18n()
  const recorder = useRecorder(onRecorded)
  const playing = usePlaying(playKey)
  const has = value.newAudio !== null || value.audioId !== null
  const duration = value.newAudio?.duration ?? value.audioDuration ?? 0
  const recording = recorder.status === 'recording'
  const pressRecord = usePressToRecord(recorder)
  const recordingLabel = pressRecord.latched ? t('recordingTapStop') : t('recording')

  const play = async () => {
    voicePlayer.unlock()
    if (playing) return voicePlayer.stop()
    if (value.newAudio) return voicePlayer.play(playKey, `draft:${playKey}`, value.newAudio.blob)
    if (!value.audioId) return
    const ticket = voicePlayer.request()
    const record = await getMedia(value.audioId)
    if (record && voicePlayer.isLatest(ticket)) voicePlayer.play(playKey, value.audioId, record.blob)
  }

  const holdHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      voicePlayer.stop()
      // Safety net: a release anywhere ends the press, even if the button re-rendered under the finger.
      const end = (ev: PointerEvent) => {
        if (ev.type === 'pointercancel') pressRecord.cancel()
        else pressRecord.release()
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
      }
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
      pressRecord.press()
    },
    onPointerUp: () => pressRecord.release(),
    onPointerCancel: () => pressRecord.cancel(),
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

  // iPhone and iPad hide the microphone switch in their own Settings app: say where.
  const errorKey = recorder.error === 'blocked' && isIos() ? 'micBlockedIos' : recorder.error ? ERROR_TEXT[recorder.error] : null
  const errorText = errorKey ? t(errorKey) : null
  const starting = recorder.status === 'starting'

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
          <span>{recording ? formatDuration(recorder.elapsed, lang) : starting ? t('recStarting') : t('recordAgain')}</span>
        </button>
        <button type="button" className="icon-btn" onClick={onRemove} aria-label={t('removeRecording')}>
          <Icon name="trash" />
        </button>
        {errorText ? (
          <p className="rec-error">{errorText}</p>
        ) : (
          <p className="rec-tip">{recording ? recordingLabel : starting ? t('recStarting') : t('holdOrTap')}</p>
        )}
      </div>
    )
  }

  return (
    <div className="rec">
      <button type="button" className="btn-record" data-recording={recording || undefined} {...holdHandlers}>
        <span className="rec-dot" aria-hidden="true" />
        <span>{recording ? recordingLabel : starting ? t('recStarting') : t('holdToRecord')}</span>
        {recording ? <span className="rec-time">{formatDuration(recorder.elapsed, lang)}</span> : null}
      </button>
      {errorText ? <p className="rec-error">{errorText}</p> : <p className="rec-tip">{t('recTapTip')}</p>}
    </div>
  )
}
