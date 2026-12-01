import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Clock, CalendarDays, ClipboardCheck, Coffee } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client.js'
import DayPicker from '../../components/DayPicker.jsx'
import WeekNavigator from '../../components/WeekNavigator.jsx'
import LessonCard from '../../components/LessonCard.jsx'
import { DAY_NAMES, formatDateUZ, DEFAULT_WEEK } from '../../utils/week.js'

function StatusBadge({ myStatus }) {
  if (myStatus === 'present')
    return (
      <span className="badge badge-green">
        <CheckCircle2 size={13} /> Qatnashdi
      </span>
    )
  if (myStatus === 'absent')
    return (
      <span className="badge badge-red">
        <XCircle size={13} /> Qatnashmadi
      </span>
    )
  return (
    <span className="badge badge-gray">
      <Clock size={13} /> Kutilmoqda
    </span>
  )
}

export default function StudentSchedule() {
  const [weekStart, setWeekStart] = useState(DEFAULT_WEEK)
  const [result, setResult] = useState(null)
  const [pickedDay, setPickedDay] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const { data } = await client.get('/student/schedule', { params: { weekStart }, signal: controller.signal })
        if (!controller.signal.aborted) setResult({ weekStart, data })
      } catch (error) {
        if (!controller.signal.aborted) setResult({ weekStart, error: error.response?.data?.message || 'Jadvalni yuklab bo‘lmadi.' })
      }
    }
    load()
    window.addEventListener('oxu-refresh', load)
    return () => {
      controller.abort()
      window.removeEventListener('oxu-refresh', load)
    }
  }, [weekStart])

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())
  const current = result?.weekStart === weekStart ? result : null
  const data = current?.data
  const activeDate = data?.dates.includes(pickedDay) ? pickedDay : data?.dates.includes(today) ? today : data?.dates[0]
  const lessons = data?.byDay[activeDate] || []

  return (
    <div className="student-week">
      <header className="student-week-heading">
        <div><h1>Haftalik jadval</h1>{data && <p><CalendarDays size={14} /> Haftada {data.total} ta dars</p>}</div>
        <Link className="btn btn-outline btn-sm" to="/student/attendance"><ClipboardCheck size={16} /> Mening davomatim</Link>
      </header>
      <WeekNavigator weekStart={weekStart} onChange={(week) => { setPickedDay(''); setWeekStart(week) }} />
      {!current && <p role="status">Jadval yuklanmoqda…</p>}
      {current?.error && <p className="form-error" role="alert">{current.error}</p>}
      {data && <DayPicker dates={data.dates} byDay={data.byDay} selected={data.dates.indexOf(activeDate)}
        onChange={(index) => setPickedDay(data.dates[index])} />}
      {activeDate && <section className="student-day">
        <header><h2>{DAY_NAMES[data.dates.indexOf(activeDate)]}</h2><time dateTime={activeDate}>{formatDateUZ(activeDate)}</time></header>
        {lessons.length ? <div className="student-lesson-grid">{lessons.map((lesson) => (
          <LessonCard key={lesson._id || lesson.id} lesson={lesson} rightBadge={<StatusBadge myStatus={lesson.myStatus} />} />
        ))}</div> : <p className="student-day-empty"><Coffee size={20} /> Bu kunga dars rejalashtirilmagan</p>}
      </section>}
    </div>
  )
}
