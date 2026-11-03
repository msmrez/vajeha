import { useRef, useState } from 'react'
import { exportBackup, importBackup } from '../data/backup'
import { COLUMN_CHOICES, REPEAT_WAIT_CHOICES, SPEAK_ON_CHOICES, type Board, type Columns, type Lang, type RepeatWait, type SpeakOn } from '../data/types'
import { cardsLookSmall } from '../lib/cardSize'
import { localizeDigits } from '../i18n/format'
import { useI18n } from '../i18n/I18nProvider'
import { STRINGS } from '../i18n/strings'
import { useStore } from '../state/AppStore'
import { useMediaUrl } from '../state/media'
import { ConfirmDialog } from './ConfirmDialog'
import { Icon } from './Icon'
import { PhotoCropper } from './PhotoCropper'
import { PinDialog } from './PinDialog'
import { PinPad } from './PinPad'
import { Segmented } from './Segmented'

function BoardRow({ board, canDelete }: { board: Board; canDelete: boolean }) {
  const { t } = useI18n()
  const { renameBoard, removeBoard } = useStore()
  const [name, setName] = useState(board.name)
  const [confirming, setConfirming] = useState(false)
  const commit = () => {
    if (name.en !== board.name.en || name.fa !== board.name.fa) void renameBoard(board, name)
  }
  const field = (l: Lang, label: string) => (
    <label className="field-label">
      <span>{label}</span>
      <input
        className="field"
        lang={l}
        dir={l === 'fa' ? 'rtl' : 'ltr'}
        value={name[l]}
        maxLength={30}
        autoComplete="off"
        onChange={(e) => setName((n) => ({ ...n, [l]: e.target.value }))}
        onBlur={commit}
      />
    </label>
  )
  return (
    <li className="board-row">
      <div className="board-fields">
        {field('en', t('boardNameEn'))}
        {field('fa', t('boardNameFa'))}
      </div>
      {canDelete ? (
        confirming ? (
          <div className="confirm">
            <p>{t('deleteBoardConfirm')}</p>
            <div className="row-end">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
                {t('cancel')}
              </button>
              <button type="button" className="btn btn-danger" onClick={() => void removeBoard(board.id)}>
                {t('delete')}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-danger-ghost" onClick={() => setConfirming(true)}>
            <Icon name="trash" />
            <span>{t('deleteBoard')}</span>
          </button>
        )
      ) : null}
    </li>
  )
}

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const { t, lang } = useI18n()
  const store = useStore()
  const { settings } = store
  const [childName, setChildName] = useState(settings.childName)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [changingPin, setChangingPin] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<File | null>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const childPhoto = useMediaUrl(settings.childPhotoId)

  const flash = (text: string) => {
    setNotice(text)
    window.setTimeout(() => setNotice(null), 2600)
  }

  const doExport = async () => {
    try {
      const blob = await exportBackup()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `vajeha-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      console.error('[vajeha] export failed', error)
      flash(t('somethingWrong'))
    }
  }

  const doImport = async (file: File) => {
    setPendingImport(null)
    try {
      await importBackup(file)
      await store.reloadAll()
      flash(t('importDone'))
    } catch (error) {
      console.warn('[vajeha] import failed', error)
      flash(t('importFailed'))
    }
  }

  return (
    <div className="parent-screen settings">
      <header className="parent-top">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <Icon name="back" />
          <span>{t('back')}</span>
        </button>
      </header>
      <h1 className="parent-title">{t('settings')}</h1>

      <section className="set-group">
        <h2>{t('language')}</h2>
        <Segmented<Lang>
          label={t('language')}
          value={settings.language}
          options={[
            { value: 'fa', label: STRINGS.fa.languageName, lang: 'fa' },
            { value: 'en', label: STRINGS.en.languageName, lang: 'en' },
          ]}
          onChange={(language) => void store.updateSettings({ language })}
        />
      </section>

      <section className="set-group">
        <h2>{t('child')}</h2>
        <div className="child-row">
          <button type="button" className="avatar" onClick={() => photoInput.current?.click()} aria-label={t('childPhoto')}>
            {childPhoto ? <img src={childPhoto} alt="" /> : <Icon name="camera" size={26} />}
          </button>
          <label className="field-label grow">
            <span>{t('childName')}</span>
            <input
              className="field"
              dir="auto"
              value={childName}
              maxLength={40}
              autoComplete="off"
              onChange={(e) => setChildName(e.target.value)}
              onBlur={() => void store.updateSettings({ childName: childName.trim() })}
            />
          </label>
        </div>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) setPhotoFile(f)
          }}
        />
      </section>

      <section className="set-group">
        <h2>{t('board')}</h2>
        <p className="field-caption">{t('columns')}</p>
        <Segmented<string>
          label={t('columns')}
          value={String(settings.columns)}
          options={COLUMN_CHOICES.map((n) => ({ value: String(n), label: localizeDigits(n, lang) }))}
          onChange={(v) => void store.updateSettings({ columns: Number(v) as Columns })}
        />
        <p className="hint">{t('columnsHint')}</p>
        {cardsLookSmall(settings.columns, window.innerWidth) ? (
          <p className="hint hint-warn" role="status">
            {t('columnsSmall', { n: localizeDigits(settings.columns, lang) })}
          </p>
        ) : null}
        <label className="toggle-row">
          <span>{t('showLabels')}</span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.showLabels}
            onChange={(e) => void store.updateSettings({ showLabels: e.target.checked })}
          />
        </label>
        <p className="field-caption">{t('repeatWait')}</p>
        <Segmented<string>
          label={t('repeatWait')}
          value={String(settings.repeatWait)}
          options={REPEAT_WAIT_CHOICES.map((n) => ({
            value: String(n),
            label: n === 0 ? t('repeatOff') : t('seconds', { n: localizeDigits(n, lang) }),
          }))}
          onChange={(v) => void store.updateSettings({ repeatWait: Number(v) as RepeatWait })}
        />
        <p className="hint">{t('repeatWaitHint')}</p>
        <p className="field-caption">{t('speakOn')}</p>
        <Segmented<SpeakOn>
          label={t('speakOn')}
          value={settings.speakOn}
          options={SPEAK_ON_CHOICES.map((v) => ({ value: v, label: t(v === 'press' ? 'speakOnPress' : 'speakOnRelease') }))}
          onChange={(speakOn) => void store.updateSettings({ speakOn })}
        />
        <p className="hint">{t('speakOnHint')}</p>
        <label className="toggle-row">
          <span>{t('usageLogSetting')}</span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.usageLog}
            onChange={(e) => void store.updateSettings({ usageLog: e.target.checked })}
          />
        </label>
        <p className="hint">{t('usageLogHint')}</p>
      </section>

      <section className="set-group">
        <h2>{t('manageBoards')}</h2>
        <p className="hint">{t('boardsHint')}</p>
        <ul className="board-list">
          {store.boards.map((b) => (
            <BoardRow key={b.id} board={b} canDelete={store.boards.length > 1} />
          ))}
        </ul>
        <button type="button" className="btn btn-soft" onClick={() => void store.addBoard()}>
          <Icon name="plus" />
          <span>{t('addBoard')}</span>
        </button>
      </section>

      <section className="set-group">
        <h2>{t('parentPin')}</h2>
        <button type="button" className="btn btn-soft" onClick={() => setChangingPin(true)}>
          {t('changePin')}
        </button>
      </section>

      <section className="set-group">
        <h2>{t('backup')}</h2>
        <p className="hint">{t('backupHint')}</p>
        <p className="hint">{t('backupPrivate')}</p>
        <div className="row-wrap">
          <button type="button" className="btn btn-soft" onClick={() => void doExport()}>
            {t('exportBackup')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => importInput.current?.click()}>
            {t('importBackup')}
          </button>
        </div>
        <input
          ref={importInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) setPendingImport(f)
          }}
        />
      </section>

      <p className="privacy">{t('privacy')}</p>
      <p className="app-version">{t('appVersion', { v: localizeDigits(__APP_VERSION__, lang) })}</p>

      {notice ? (
        <div className="toast" role="status">
          {notice}
        </div>
      ) : null}

      {pendingImport ? (
        <ConfirmDialog
          title={t('importBackup')}
          body={t('importConfirm')}
          onDismiss={() => setPendingImport(null)}
          actions={[
            { label: t('restore'), tone: 'danger', onClick: () => void doImport(pendingImport) },
            { label: t('cancel'), tone: 'ghost', onClick: () => setPendingImport(null) },
          ]}
        />
      ) : null}

      {photoFile ? (
        <PhotoCropper
          file={photoFile}
          onCancel={() => setPhotoFile(null)}
          onDone={(blob) => {
            setPhotoFile(null)
            void store.setChildPhoto(blob)
          }}
        />
      ) : null}

      {changingPin ? (
        <PinDialog label={t('changePin')}>
          <PinPad
            title={t('newPin')}
            onCancel={() => setChangingPin(false)}
            onComplete={async (pin) => {
              await store.setPin(pin)
              setChangingPin(false)
              flash(t('pinChanged'))
              return true
            }}
          />
        </PinDialog>
      ) : null}
    </div>
  )
}
