import { useEffect, useId, useRef, useState } from 'react'
import { Check, Download, Eye, X } from 'lucide-react'
import client from '../../api/client.js'
import PageHeader from '../../components/PageHeader.jsx'
import { announcementKinds, announcementStatuses, lessonLocation, protocolStatuses } from '../../utils/openLessons.js'
import { formatDateUZ } from '../../utils/week.js'

function ReviewDialog({ row, onClose, onUpdate }) {
  const dialog = useRef(null)
  const id = useId()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lesson = row.lesson
  const groups = row.groups?.length ? row.groups : lesson?.groups
  const isProtocol = row.status === 'approved' && row.protocolStatus === 'uploaded'
  const canReview = row.status === 'pending' || isProtocol
  const details = [
    ['O‘qituvchi', row.teacher?.fullName],
    ['Fan', lesson?.subject?.name],
    ['Dars turi', announcementKinds[row.kind]?.label],
    ['Kafedra', row.department || lesson?.subject?.department],
    ['Jadval', lesson && `${formatDateUZ(lesson.date)} · ${lesson.pairNumber || '—'}-para · ${lesson.startTime}–${lesson.endTime} · ${lesson.type}`],
    ['Guruh', groups?.map((group) => group.name).join(', ')],
    ['Davomat ro‘yxatidagi talabalar', row.studentCount],
    ['Dars bo‘yicha qatnashganlar', row.attendanceSummary && `${row.attendanceSummary.present} / ${row.attendanceSummary.total}`],
    ['Manzil', row.location || (lesson && lessonLocation(lesson))],
    ['Universitet hududidami?', typeof row.onCampus === 'boolean' ? (row.onCampus ? 'Ha' : 'Yo‘q') : null],
    ['Qo‘shimcha ma’lumotlar', row.notes],
    ['Bayonnoma', protocolStatuses[row.protocolStatus]],
    ['Bayonnoma nomi', row.protocol?.title],
    ['Fakultet', row.protocol?.faculty],
    ['Bayonnomadagi bino', row.protocol?.building],
    ['Bayonnomada qayd etilgan qatnashuv', row.protocol?.participantCount],
  ]

  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])

  async function review(status) {
    setError('')
    if (status === 'rejected' && !note.trim()) {
      setError('Rad etish sababini yozing.')
      return
    }
    setBusy(true)
    try {
      await client.put(`/open-lessons/${row._id}/${isProtocol ? 'protocol-review' : 'review'}`, { status, reviewNote: note })
      onUpdate()
    } catch (err) {
      setError(err.response?.data?.message || 'Qarorni saqlab bo‘lmadi.')
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    try {
      const { data } = await client.get(`/open-lessons/${row._id}/protocol`, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = row.protocol?.name || 'bayonnoma.pdf'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('Bayonnomani yuklab bo‘lmadi.')
    }
  }

  return (
    <dialog ref={dialog} className="lesson-start-dialog" aria-labelledby={id}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
      <header className="lesson-start-header">
        <h2 id={id}>{isProtocol ? 'Bayonnomani tekshirish' : row.title}</h2>
        <button type="button" className="lesson-start-close" onClick={onClose} disabled={busy} aria-label="Yopish"><X size={20} /></button>
      </header>
      <div className="lesson-start-body">
        <p className="lesson-start-summary">{row.topic}</p>
        <dl className="announcement-review-details">{details.map(([name, value]) => (
          <div key={name}><dt>{name}</dt><dd>{value ?? '—'}</dd></div>
        ))}</dl>
        {row.reviewNote && <p>E’lon izohi: {row.reviewNote}</p>}
        {row.protocolReviewNote && <p>Bayonnoma izohi: {row.protocolReviewNote}</p>}
        <div className="lesson-start-actions">
          {row.protocol?.name && <button type="button" className="btn btn-outline" onClick={download}><Download size={16} /> PDF yuklab olish</button>}
          {row.protocol?.videoUrl && <a href={row.protocol.videoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Dars videosini ochish</a>}
        </div>
        {canReview && (
          <div className="announcement-review">
            <label>{isProtocol ? 'Bayonnoma bo‘yicha izoh' : 'E’lon bo‘yicha izoh'}
              <textarea className="form-control" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
            </label>
            <div className="lesson-start-actions">
              <button className="btn btn-primary" disabled={busy} onClick={() => review('approved')}><Check size={16} /> Tasdiqlash</button>
              <button className="btn btn-outline" disabled={busy} onClick={() => review('rejected')}><X size={16} /> Rad etish</button>
            </div>
          </div>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </dialog>
  )
}

export default function AdminOpenLessons() {
  const [rows, setRows] = useState(null)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')

  async function load(signal) {
    try {
      const { data } = await client.get('/open-lessons', { signal })
      if (!signal?.aborted) { setRows(data); setError('') }
    } catch {
      if (!signal?.aborted) setError('E’lonlarni yuklab bo‘lmadi.')
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const refresh = () => load(controller.signal)
    refresh()
    window.addEventListener('oxu-refresh', refresh)
    return () => {
      controller.abort()
      window.removeEventListener('oxu-refresh', refresh)
    }
  }, [])

  return (
    <div className="open-page">
      <PageHeader eyebrow="Boshqaruv" title="Ochiq dars e’lonlari" subtitle="Dars e’lonlari va bayonnomalarni ko‘rib chiqing." />
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="announcement-list">
        <h2>So‘rovlar {rows && <span>{rows.length} ta</span>}</h2>
        {rows?.length ? <div className="announcement-table-wrap"><table className="announcement-table">
          <thead><tr><th>O‘qituvchi</th><th>Turi</th><th>Mavzu</th><th>Sana</th><th>Holati</th><th>Bayonnoma</th><th>Amal</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={row._id}>
            <td>{row.teacher?.fullName || '—'}</td>
            <td>{announcementKinds[row.kind]?.label}</td>
            <td><strong>{row.topic}</strong><small>{row.lesson?.subject?.name}</small></td>
            <td>{row.lesson && `${formatDateUZ(row.lesson.date)} · ${row.lesson.startTime}`}</td>
            <td><span className={`announcement-status ${row.status}`}>{announcementStatuses[row.status]}</span></td>
            <td><span className={`protocol-badge ${row.protocolStatus}`}>{protocolStatuses[row.protocolStatus]}</span></td>
            <td><button type="button" className="btn btn-outline btn-sm" onClick={() => setSelected(row)}><Eye size={15} />
              {row.protocolStatus === 'uploaded' ? 'Bayonnomani tekshirish' : 'Batafsil'}
            </button></td>
          </tr>)}</tbody>
        </table></div> : <p className="announcement-list-empty">{rows ? 'Hali so‘rov yuborilmagan.' : error ? 'So‘rovlar ro‘yxati mavjud emas.' : 'So‘rovlar yuklanmoqda…'}</p>}
      </section>
      {selected && <ReviewDialog row={selected} onClose={() => setSelected(null)}
        onUpdate={() => { setSelected(null); load() }} />}
    </div>
  )
}
