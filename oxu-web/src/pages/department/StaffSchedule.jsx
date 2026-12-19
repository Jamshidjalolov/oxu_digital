import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, CalendarDays, MapPin } from 'lucide-react'
import client from '../../api/client.js'
import WeekNavigator from '../../components/WeekNavigator.jsx'
import useRealtimeRevision from '../../useRealtimeRevision.js'
import { DAY_NAMES, DEFAULT_WEEK, formatDateUZ, getMonday, toISODate } from '../../utils/week.js'
import './staff.css'

export default function StaffSchedule() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const revision = useRealtimeRevision()
  const requested = params.get('week')
  const weekStart = /^\d{4}-\d{2}-\d{2}$/.test(requested || '') ? toISODate(getMonday(requested)) : DEFAULT_WEEK
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())
  const selectedDay = data?.dates?.includes(params.get('day')) ? params.get('day') : data?.dates?.includes(today) ? today : data?.dates?.[0]

  useEffect(() => {
    let active = true
    setLoading(true)
    client.get(`/teacher/department-staff/${id}/schedule`, { params: { weekStart } })
      .then(response => { if (active) { setData(response.data); setError('') } })
      .catch(err => { if (active) setError(err.response?.data?.message || 'Jadvalni yuklab bo‘lmadi') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, weekStart, revision])

  const changeDay = day => setParams({ week: weekStart, day })
  return <div className="staff-schedule-page"><Link className="staff-back" to="/department-head/staff"><ArrowLeft size={17}/> Kafedra o‘qituvchilariga qaytish</Link><header className="staff-hero"><span className="staff-kicker">O‘QITUVCHI VAQTI</span><h1>{data?.teacher?.fullName || 'O‘qituvchi jadvali'}</h1><p>{data?.teacher?.department?.name || 'Kafedra biriktirilmagan'} · Haftalik bo‘sh va band paralar</p><div className="staff-hero-stats"><span><CalendarDays size={17}/><strong>{data?.busy || 0}</strong> band para</span><span><BookOpen size={17}/><strong>{data?.free ?? 54}</strong> bo‘sh para</span></div></header><WeekNavigator weekStart={weekStart} onChange={week => setParams({ week })}/>{error && <p className="form-error" role="alert">{error}</p>}{loading && <p className="page-loading">Jadval yuklanmoqda…</p>}{data && <><div className="staff-days">{data.dates.map((date, index) => { const count = data.byDay[date].filter(slot => slot.lesson).length; return <button key={date} type="button" className={`${date === selectedDay ? 'active' : ''} ${date === today ? 'today' : ''}`} onClick={() => changeDay(date)}><span>{DAY_NAMES[index]}</span><strong>{formatDateUZ(date)}</strong><small>{count ? `${count} band · ${9 - count} bo‘sh` : '9 para bo‘sh'}</small></button> })}</div><div className="staff-slot-head"><div><span>{DAY_NAMES[data.dates.indexOf(selectedDay)]}</span><h2>{formatDateUZ(selectedDay)}</h2></div><div className="staff-legend"><i className="free"/> Bo‘sh <i className="busy"/> Band</div></div><div className="staff-slots">{data.byDay[selectedDay].map(slot => <article key={slot.pairNumber} className={`staff-slot ${slot.lesson ? 'is-busy' : 'is-free'}`}><div className="staff-slot-time"><b>{slot.pairNumber}-para</b><span>{slot.startTime}–{slot.endTime}</span></div>{slot.lesson ? <div className="staff-slot-detail"><strong>{slot.lesson.subject?.name || 'Fan ko‘rsatilmagan'}</strong><span>{slot.lesson.type} · {slot.lesson.groups?.map(group => group.name).join(', ') || 'Guruh ko‘rsatilmagan'}</span><small><MapPin size={13}/>{slot.lesson.building || 'Bino yo‘q'} · {slot.lesson.room || 'Xona yo‘q'}</small></div> : <div className="staff-slot-detail"><strong>Bo‘sh vaqt</strong><span>Bu paraga dars biriktirilmagan</span></div>}<span className="staff-slot-state">{slot.lesson ? 'Band' : 'Bo‘sh'}</span></article>)}</div></>}</div>
}
