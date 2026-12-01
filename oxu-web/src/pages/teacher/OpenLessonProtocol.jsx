import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, Download, FileText, Save, Send, Upload } from 'lucide-react'
import client from '../../api/client.js'
import { announcementCode, announcementKinds, formatAnnouncementTime, protocolPdfLimit, protocolStatuses, readProtocolPdf } from '../../utils/openLessons.js'
import { formatDateUZ } from '../../utils/week.js'

function DocumentFields({ data, onSaved }) {
  const { protocol, lesson, protocolStatus, canEdit, blockedReason, participantCount } = data
  const [title, setTitle] = useState(protocol?.title ?? `${data.title} · Bayonnoma`.slice(0, 200))
  const [videoUrl, setVideoUrl] = useState(protocol?.videoUrl || '')
  const [faculty, setFaculty] = useState(protocol?.faculty || data.faculty || '')
  const [building, setBuilding] = useState(protocol?.building || lesson?.building || '')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const groups = data.groups?.length ? data.groups : lesson?.groups || []
  const submitted = Boolean(protocol?.submittedAt) || ['uploaded', 'approved'].includes(protocolStatus)
  const attendanceMissing = participantCount == null

  async function save(intent) {
    setError('')
    if (!canEdit || busy) return
    if (intent === 'submit' && (title.trim().length < 5 || !videoUrl.trim() || !building.trim() || (!file && !protocol?.name))) {
      setError('Hujjat nomi, bino, video havolasi va PDF faylni to‘ldiring.')
      return
    }
    if (intent === 'submit' && attendanceMissing) {
      setError('Avval shu darsning davomatini saqlang.')
      return
    }
    setBusy(intent)
    try {
      const attachment = file ? { name: file.name, data: await readProtocolPdf(file) } : undefined
      await client.put(`/open-lessons/${data._id}/protocol`, { intent, title, videoUrl, faculty, building, file: attachment })
      onSaved(intent)
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Bayonnomani saqlab bo‘lmadi.')
    } finally {
      setBusy('')
    }
  }

  async function download() {
    try {
      const result = await client.get(`/open-lessons/${data._id}/protocol`, { responseType: 'blob' })
      const url = URL.createObjectURL(result.data)
      const link = document.createElement('a')
      link.href = url
      link.download = protocol.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('Saqlangan PDF faylni yuklab bo‘lmadi.')
    }
  }

  return (
    <form className="announcement-sheet protocol-sheet" onSubmit={(event) => { event.preventDefault(); save('submit') }}>
      <header className="announcement-sheet-head">
        <FileText size={23} />
        <div><h1>{announcementKinds[data.kind]?.label || 'Dars'} bayonnomasi</h1><p>{data.topic}</p></div>
        <span className={`protocol-badge ${protocolStatus}`}>{protocolStatuses[protocolStatus]}</span>
      </header>
      <div className="announcement-form-layout">
        <section className="announcement-fields protocol-fields">
          <h2><FileText size={17} /> Hujjat ma’lumotlari</h2>
          <label className="protocol-field is-wide">Hujjat nomi
            <input className="form-control" value={title} maxLength={200} readOnly={!canEdit} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="protocol-field is-wide">Fakulteti
            <input className="form-control" value={faculty} maxLength={160} placeholder="Fakultet nomi" readOnly={!canEdit || Boolean(data.faculty)} onChange={(event) => setFaculty(event.target.value)} />
          </label>
          <label className="protocol-field is-wide">Dars videosi havolasi
            <input className="form-control" type="url" placeholder="https://…" value={videoUrl} maxLength={1000} readOnly={!canEdit}
              onChange={(event) => setVideoUrl(event.target.value)} />
          </label>
          <div className="protocol-file is-wide">
            {canEdit && <label><Upload size={18} /><span>Bayonnomaning elektron nusxasi <small>PDF · 5 MB gacha</small></span>
              <input type="file" accept=".pdf,application/pdf" onChange={(event) => {
                const selected = event.target.files?.[0]
                if (!selected) return
                if (selected.size > protocolPdfLimit || !/\.pdf$/i.test(selected.name)) {
                  setError('5 MB gacha bo‘lgan PDF fayl tanlang.')
                  event.target.value = ''
                  return
                }
                setError('')
                setFile(selected)
              }} />
            </label>}
            {file && <small>Tanlandi · {file.name}</small>}
            {protocol?.name && <button className="btn btn-outline btn-sm" type="button" onClick={download}><Download size={15} /> {protocol.name}</button>}
          </div>
        </section>
        <section className="announcement-fields announcement-schedule-fields protocol-fields">
          <h2><CalendarDays size={17} /> Dars va davomat</h2>
          <label className="protocol-field">Yaratuvchi kodi
            <input className="form-control" readOnly value={data.creatorCode} />
          </label>
          <label className="protocol-field">Dars sanasi
            <input className="form-control" readOnly value={lesson ? formatDateUZ(lesson.date) : '—'} />
          </label>
          <label className="protocol-field is-wide">Kafedra
            <input className="form-control" readOnly value={data.department || 'Biriktirilmagan'} />
          </label>
          <label className="protocol-field">Guruhlar
            <input className="form-control" readOnly value={groups.map((group) => group.name).join(', ') || '—'} />
          </label>
          <label className="protocol-field">Qatnashgan talabalar
            <input className="form-control" readOnly value={attendanceMissing ? 'Davomat olinmagan' : participantCount} />
          </label>
          <label className="protocol-field is-wide">Bog‘langan e’lon
            <input className="form-control" readOnly value={`${announcementCode(data._id)} · ${data.title}`} />
          </label>
          <label className="protocol-field is-wide">Bino
            <input className="form-control" value={building} maxLength={160} readOnly={!canEdit || Boolean(lesson?.building)}
              onChange={(event) => setBuilding(event.target.value)} />
          </label>
        </section>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="protocol-footer">
        <div>
          {canEdit && <p>Yuborish muddati · {formatAnnouncementTime(Date.parse(data.protocolDueAt))}</p>}
          {canEdit && attendanceMissing && <p>Yuborish uchun darsning davomatini saqlang.</p>}
          {!canEdit && (data.protocolReviewNote || !submitted) && <p>{data.protocolReviewNote || blockedReason}</p>}
        </div>
        {canEdit && <div className="announcement-sheet-actions">
          <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => save('draft')}><Save size={16} /> Qoralama saqlash</button>
          <button className="btn btn-primary" disabled={Boolean(busy) || attendanceMissing}><Send size={16} /> {busy === 'submit' ? 'Yuborilmoqda…' : 'Tekshiruvga yuborish'}</button>
        </div>}
      </div>
    </form>
  )
}

export default function OpenLessonProtocol({ basePath = '/teacher' }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [result, setResult] = useState(null)
  const listPath = `${basePath}/open-lessons/protocols`
  useEffect(() => {
    const controller = new AbortController()
    client.get(`/open-lessons/${id}/protocol-details`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResult({ id, data }) })
      .catch((err) => {
        if (!controller.signal.aborted) setResult({ id, error: err.response?.data?.message || 'Bayonnomani yuklab bo‘lmadi.' })
      })
    return () => controller.abort()
  }, [id])
  const current = result?.id === id ? result : null
  return (
    <div className="open-page announcement-create">
      <Link className="announcement-back" to={listPath}><ChevronLeft size={18} /> Bayonnomalar</Link>
      {!current ? <p role="status">Bayonnoma yuklanmoqda…</p>
        : current.error ? <p className="form-error" role="alert">{current.error}</p>
          : <DocumentFields key={id} data={current.data} onSaved={(intent) => navigate(listPath, { replace: true, state: { protocolSaved: intent } })} />}
    </div>
  )
}
