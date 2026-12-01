import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, Eye, FilePenLine, Megaphone } from 'lucide-react'
import client from '../../api/client.js'
import { announcementCode, announcementKinds, announcementStatuses, formatAnnouncementTime, lessonLocation, protocolStatuses } from '../../utils/openLessons.js'
import { formatDateUZ } from '../../utils/week.js'

const instructions = [
  ['Dars jadvalidan darsni toping', 'Ochiq, sayyor va binar darsga kamida 24 soat oldin e’lon yuboriladi.'],
  ['«Ochiq dars e’loni» tugmasini bosing', 'Tugma dars kartasida «Davomat» yonida joylashgan.'],
  ['E’lon turini tanlang', 'Ochilgan oynada dars ma’lumotlarini tekshirib, «Davom etish» tugmasini bosing.'],
  ['Mavzuni kiriting va e’lonni saqlang', 'Fan, kafedra, sana, para, guruh va talabalar soni jadval asosida to‘ldiriladi.'],
]

function ProtocolCell({ row, listPath }) {
  const { lesson, protocolStatus, protocolDueAt } = row
  if (row.status !== 'approved') return '—'
  const started = lesson && Date.now() >= Date.parse(`${lesson.date}T${lesson.endTime}:00+05:00`)
  const editable = started && Date.now() <= Date.parse(protocolDueAt) && ['pending', 'draft'].includes(protocolStatus)
  const canOpen = editable || protocolStatus !== 'pending'
  return (
    <div className="protocol-cell">
      <span className={`protocol-badge ${protocolStatus}`}>{protocolStatuses[protocolStatus] || '—'}</span>
      {canOpen ? <Link className="protocol-row-link" to={`${listPath}/${row._id}`}>
        {editable ? <FilePenLine size={14} /> : <Eye size={14} />}
        {editable ? (protocolStatus === 'draft' ? 'Davom ettirish' : 'Yozish') : 'Ko‘rish'}
      </Link> : <small>{lesson ? 'Darsdan keyin ochiladi' : 'Dars jadvalda topilmadi'}</small>}
      {editable && <small>{formatAnnouncementTime(Date.parse(protocolDueAt))} gacha</small>}
      {row.protocolReviewNote && <small>{row.protocolReviewNote}</small>}
    </div>
  )
}

export default function OpenLessons({ basePath = '/teacher', schedulePath = '/teacher', protocolsOnly = false }) {
  const { state } = useLocation()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(0)
  const listPath = `${basePath}/open-lessons/protocols`
  const filtered = rows?.filter((row) => !protocolsOnly || row.status === 'approved') ?? []
  const pageSize = 5
  const totalPages = Math.ceil(filtered.length / pageSize)
  const currentPage = Math.min(page, Math.max(0, totalPages - 1))

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const { data } = await client.get('/open-lessons', { signal: controller.signal })
        if (!controller.signal.aborted) { setRows(data); setError('') }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.response?.data?.message || 'E’lonlarni yuklab bo‘lmadi.')
      }
    }
    load()
    window.addEventListener('oxu-refresh', load)
    return () => {
      controller.abort()
      window.removeEventListener('oxu-refresh', load)
    }
  }, [])

  return (
    <div className="open-page">
      {protocolsOnly ? <header className="protocol-list-heading">
        <div><h1>Dars bayonnomalari</h1><p>Bayonnoma tasdiqlangan dars tugaganidan keyin 5 kun ichida yuboriladi.</p></div>
        <Link className="btn btn-outline btn-sm" to={`${basePath}/open-lessons`}><Megaphone size={16} /> E’lonlarim</Link>
      </header> : <section className="open-instruction">
        <h1>Ochiq, sayyor va binar dars e’loni qanday beriladi?</h1>
        <ol>{instructions.map(([title, description]) => <li key={title}><strong>{title}</strong><span>{description}</span></li>)}</ol>
        <Link className="btn btn-primary" to={schedulePath}><CalendarDays size={16} /> Dars jadvaliga o‘tish</Link>
      </section>}
      {state?.saved && <p role="status" className="announcement-saved">E’lon saqlandi va admin tasdig‘iga yuborildi.</p>}
      {state?.protocolSaved && <p role="status" className="announcement-saved">{state.protocolSaved === 'draft' ? 'Bayonnoma qoralama sifatida saqlandi.' : 'Bayonnoma admin tekshiruviga yuborildi.'}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="announcement-list">
        <h2>{protocolsOnly ? 'Tasdiqlangan darslar' : 'Mening e’lonlarim'} {rows && <span>{filtered.length} ta</span>}</h2>
        {filtered.length ? <div className="announcement-table-wrap"><table className="announcement-table protocol-table">
          <thead><tr><th>Kod / turi</th><th>Sana / para</th><th>Fan va mavzu</th><th>Guruh / manzil</th>{!protocolsOnly && <th>E’lon holati</th>}<th>Bayonnoma</th></tr></thead>
          <tbody>{filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((row) => {
            const lesson = row.lesson
            const groups = row.groups?.length ? row.groups : lesson?.groups
            return (
              <tr key={row._id}>
                <td><strong>{announcementCode(row._id)}</strong><small>{announcementKinds[row.kind]?.label}</small></td>
                <td>{lesson ? formatDateUZ(lesson.date) : '—'}<small>{lesson?.pairNumber ? `${lesson.pairNumber}-para · ${lesson.startTime}` : ''}</small></td>
                <td><strong>{lesson?.subject?.name || row.title}</strong><small>{row.topic}</small></td>
                <td>{groups?.map((group) => group.name).join(', ') || '—'}<small>{row.location || (lesson && lessonLocation(lesson)) || '—'}</small>
                  {row.studentCount != null && <small>Ro‘yxatda {row.studentCount} ta talaba</small>}
                  {row.attendanceSummary && <small>Dars bo‘yicha qatnashganlar {row.attendanceSummary.present} / {row.attendanceSummary.total}</small>}
                </td>
                {!protocolsOnly && <td><span className={`announcement-status ${row.status}`}>{announcementStatuses[row.status]}</span>{row.reviewNote && <small>{row.reviewNote}</small>}</td>}
                <td><ProtocolCell row={row} listPath={listPath} /></td>
              </tr>
            )
          })}</tbody>
        </table></div> : <p className="announcement-list-empty">{rows ? (protocolsOnly ? 'Bayonnoma uchun tasdiqlangan darslar yo‘q.' : 'Hali e’lon yuborilmagan.') : error ? 'Ro‘yxatni yuklab bo‘lmadi.' : 'Yuklanmoqda…'}</p>}
        {totalPages > 1 && <div className="protocol-pagination">
          <button className="btn btn-outline btn-sm" type="button" aria-label="Oldingi sahifa" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>
          <span>{currentPage + 1} / {totalPages}</span>
          <button className="btn btn-outline btn-sm" type="button" aria-label="Keyingi sahifa" disabled={currentPage + 1 === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button>
        </div>}
      </section>
    </div>
  )
}
