import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, Coffee } from 'lucide-react'
import client from '../../api/client.js'
import DayPicker from '../../components/DayPicker.jsx'
import WeekNavigator from '../../components/WeekNavigator.jsx'
import LessonCard from '../../components/LessonCard.jsx'
import OpenLessonStart from '../../components/OpenLessonStart.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { announcementDeadline } from '../../utils/openLessons.js'
import { DAY_NAMES, formatDateUZ, DEFAULT_WEEK, getMonday, toISODate } from '../../utils/week.js'

const lessonsPerPage = 2

function ScheduleDay({ date, index, lessons, today, selected, now, onAnnouncement }) {
  const [page, setPage] = useState(0)
  const pageCount = Math.ceil(lessons.length / lessonsPerPage)
  const currentPage = Math.min(page, Math.max(0, pageCount - 1))
  return (
    <section className={`teacher-week-day${date === today ? ' is-today' : ''}${selected ? ' is-selected' : ''}`}>
      <header className="teacher-day-heading">
        <div><h2>{DAY_NAMES[index]}</h2><time dateTime={date}>{formatDateUZ(date)}</time></div>
        <span className={`teacher-day-count${lessons.length ? ' is-busy' : ''}`}>
          {date === today ? 'Bugun' : lessons.length ? `${lessons.length} ta dars` : 'Bo‘sh'}
        </span>
      </header>
      {lessons.length === 0 ? (
        <div className="teacher-day-empty"><Coffee size={18} /> Dars rejalashtirilmagan</div>
      ) : (
        <div className="teacher-lesson-grid">
          {lessons.slice(currentPage * lessonsPerPage, (currentPage + 1) * lessonsPerPage).map((lesson) => (
            <LessonCard key={lesson._id || lesson.id} lesson={lesson} showAttendanceButton
              onAnnouncement={onAnnouncement} announcementDisabled={!(now <= announcementDeadline(lesson))} />
          ))}
        </div>
      )}
      {pageCount > 1 && (
        <div className="teacher-day-pages" aria-label={`${DAY_NAMES[index]} darslari`}>
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} aria-label="Oldingi darslar"><ChevronLeft size={16} /></button>
          <span>{currentPage + 1} / {pageCount}</span>
          <button type="button" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)} aria-label="Keyingi darslar"><ChevronRight size={16} /></button>
        </div>
      )}
    </section>
  )
}

export default function TeacherSchedule({ basePath = '/teacher' }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const requestedWeek = params.get('week')
  const weekStart = /^\d{4}-\d{2}-\d{2}$/.test(requestedWeek || '') && Number.isFinite(Date.parse(requestedWeek))
    ? toISODate(getMonday(requestedWeek)) : DEFAULT_WEEK
  const [result, setResult] = useState(null)
  const [pickedLesson, setPickedLesson] = useState(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [now, setNow] = useState(Date.now)
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(now)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const { data } = await client.get('/teacher/schedule', { params: { weekStart }, signal: controller.signal })
        if (!controller.signal.aborted) setResult({ weekStart, data })
      } catch (err) {
        if (!controller.signal.aborted) setResult({ weekStart, error: err.response?.data?.message || 'Jadvalni yuklab bo‘lmadi.' })
      }
    }
    load()
    window.addEventListener('oxu-refresh', load)
    return () => {
      controller.abort()
      window.removeEventListener('oxu-refresh', load)
    }
  }, [weekStart])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  const current = result?.weekStart === weekStart ? result : null
  const data = current?.data
  const canAnnounce = user?.role === 'teacher' || user?.role === 'department_head'

  const visibleDate = data?.dates.includes(selectedDate) ? selectedDate : data?.dates.includes(today) ? today : data?.dates[0]

  function continueAnnouncement(kind) {
    const lessonId = pickedLesson._id || pickedLesson.id
    const query = new URLSearchParams({ kind, week: weekStart })
    navigate(`${basePath}/open-lessons/create/${lessonId}?${query}`)
  }

  return (
    <div className="teacher-week">
      <header className="teacher-week-heading">
        <h1>Haftalik jadval</h1>
        {data && <span><CalendarDays size={16} /> {data.total} ta dars · {data.dates.filter((date) => data.byDay[date]?.length).length} kun</span>}
      </header>
      <WeekNavigator weekStart={weekStart} onChange={(week) => {
        setSelectedDate('')
        setParams({ week })
      }} />
      {current?.error && <p className="form-error" role="alert">{current.error}</p>}
      {!current && <p role="status">Jadval yuklanmoqda…</p>}
      {data && <>
        <div className="teacher-week-picker">
          <DayPicker dates={data.dates} byDay={data.byDay} selected={data.dates.indexOf(visibleDate)}
            onChange={(index) => setSelectedDate(data.dates[index])} />
        </div>
        <div className="teacher-week-grid">
          {data.dates.map((date, index) => <ScheduleDay key={date} date={date} index={index}
            lessons={data.byDay[date] || []} today={today} now={now} selected={visibleDate === date}
            onAnnouncement={canAnnounce ? setPickedLesson : undefined} />)}
        </div>
      </>}
      {pickedLesson && (
        <OpenLessonStart lesson={pickedLesson} department={pickedLesson.subject?.department || user?.department?.name}
          onClose={() => setPickedLesson(null)} onContinue={continueAnnouncement} />
      )}
    </div>
  )
}
