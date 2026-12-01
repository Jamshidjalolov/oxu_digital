import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  GraduationCap,
  Layers,
  CalendarDays,
  ArrowRight,
  UserPlus,
  Grid3x3,
  BarChart3,
  RefreshCw,
  MapPin,
} from 'lucide-react'
import client from '../../api/client.js'
import {
  toISODate,
  getMonday,
  weekDates,
  DAY_NAMES,
  formatDateUZ,
} from '../../utils/week.js'
import { useAuth } from '../../context/AuthContext.jsx'

const quickLinks = [
  {
    to: '/admin/users',
    icon: UserPlus,
    title: 'Foydalanuvchilar',
    note: 'Hisoblar va kirish huquqlari',
    color: 'blue',
  },
  {
    to: '/admin/schedule',
    icon: Grid3x3,
    title: 'Darsni rejalashtirish',
    note: 'Guruh, o‘qituvchi va auditoriya',
    color: 'green',
  },
  {
    to: '/admin/report',
    icon: BarChart3,
    title: 'Hisobotlarni ko‘rish',
    note: 'Haftalik yuklama tahlili',
    color: 'orange',
  },
]

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  useEffect(()=>{const update=()=>setRevision(n=>n+1);window.addEventListener('oxu-refresh',update);return()=>window.removeEventListener('oxu-refresh',update);},[])
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())
  const weekStart = toISODate(getMonday(today))

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    Promise.all([
      client.get('/admin/users', {
        params: { role: 'teacher' },
        signal: controller.signal,
      }),
      client.get('/admin/users', {
        params: { role: 'student' },
        signal: controller.signal,
      }),
      client.get('/admin/groups', { signal: controller.signal }),
      client.get('/admin/lessons', {
        params: { weekStart },
        signal: controller.signal,
      }),
    ])
      .then(([teachers, students, groups, lessons]) => {
        if (!controller.signal.aborted)
          setData({
            teachers: teachers.data.length,
            students: students.data.length,
            groups: groups.data.length,
            lessons: lessons.data,
          })
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            'Ma’lumotlarni yuklab bo‘lmadi. Server ulanishini tekshiring va qayta urinib ko‘ring.',
          )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [revision, weekStart])

  const todayLessons = (data?.lessons || [])
    .filter((l) => l.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  const days = weekDates(weekStart).map((date, i) => ({
    date,
    label: DAY_NAMES[i],
    count: (data?.lessons || []).filter((l) => l.date === date).length,
  }))
  const max = Math.max(1, ...days.map((d) => d.count))
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
  const firstName = user?.fullName?.split(' ')[0] || 'Admin'
  const cards = [
    {
      icon: Users,
      label: 'O‘qituvchilar',
      value: data?.teachers,
      tone: '#4e51ca',
      to: '/admin/users',
    },
    {
      icon: GraduationCap,
      label: 'Talabalar',
      value: data?.students,
      tone: '#087c68',
      to: '/admin/users',
    },
    {
      icon: Layers,
      label: 'O‘quv guruhlari',
      value: data?.groups,
      tone: '#765087',
      to: '/admin/groups-subjects',
    },
    {
      icon: CalendarDays,
      label: 'Bugungi darslar',
      value: data ? todayLessons.length : null,
      tone: '#a16018',
      to: '/admin/schedule',
    },
  ]

  return (
    <div className="dashboard workspace-dashboard">
      <section className="dashboard-welcome-strip">
        <div>
          <p className="dashboard-date"><CalendarDays size={15} /> {formatDateUZ(today)}</p>
          <h1>
            {hour < 12
              ? 'Xayrli tong'
              : hour < 18
                ? 'Xayrli kun'
                : 'Xayrli kech'}
            , {firstName}!
          </h1>
          <p>{error ? 'Jadvalni yuklab bo‘lmadi.' : loading ? 'Jadval yuklanmoqda…' : `Bugun ${todayLessons.length} ta, shu haftada ${data?.lessons.length ?? 0} ta dars rejalashtirilgan.`}</p>
        </div>
        <div className="dashboard-welcome-actions">
          <button className="btn btn-outline" type="button" disabled={loading} onClick={() => setRevision((r) => r + 1)}>
            <RefreshCw size={15} className={loading ? 'refresh-spinning' : ''} /> Yangilash
          </button>
          <Link className="btn btn-primary" to="/admin/schedule">Dars jadvali <ArrowRight size={17} /></Link>
        </div>
      </section>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="stats-grid" aria-busy={loading}>
        {cards.map(({ icon: Icon, label, value, tone, to }) => (
          <Link className="stat-card" to={to} key={label} style={{ '--tone': tone }}>
            <div className="stat-top">
              <span className="stat-label">{label}</span>
              <div className="stat-icon">
                <Icon size={20} />
              </div>
            </div>
            <div className="stat-value">{loading ? '…' : (value ?? '—')}</div>
            <ArrowRight className="dashboard-stat-arrow" size={17} aria-hidden="true" />
          </Link>
        ))}
      </div>
      <div className="dashboard-columns">
        <section className="card agenda-card">
          <div className="dashboard-section-head">
            <div>
              <h3>Bugungi darslar</h3>
              <p>
                {formatDateUZ(today)} ·{' '}
                {data ? `${todayLessons.length} ta dars` : 'Yuklanmoqda'}
              </p>
            </div>
            <Link to="/admin/schedule" className="text-link">
              Barchasi <ArrowRight size={14} />
            </Link>
          </div>
          {loading ? (
            <div className="page-loading">Jadval yuklanmoqda...</div>
          ) : error ? (
            <div className="dashboard-empty">
              Jadval ma’lumotlari mavjud emas.
            </div>
          ) : todayLessons.length ? (
            <div className="agenda-list">
              {todayLessons.slice(0, 5).map((l) => (
                <div className="agenda-row" key={l._id}>
                  <div className="agenda-time">
                    <strong>{l.startTime}</strong>
                    <span>{l.endTime}</span>
                  </div>
                  <div className="agenda-info">
                    <strong>{l.subject?.name || 'Dars'}</strong>
                    <span>{l.teacher?.fullName}</span>
                    <div className="agenda-meta">
                      <span>
                        <Users size={12} />{' '}
                        {(l.groups || []).map((g) => g.name).join(', ')}
                      </span>
                      <span>
                        <MapPin size={12} /> {l.room}-xona
                      </span>
                    </div>
                  </div>
                  <span
                    className={`badge ${l.type === 'Amaliyot' ? 'badge-green' : 'badge-blue'}`}
                  >
                    {l.type}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty">
              <CalendarDays size={30} />
              <strong>Bugun uchun dars belgilanmagan</strong>
              <span>
                Jadval bo‘limida yangi dars rejalashtirishingiz mumkin.
              </span>
              <Link to="/admin/schedule" className="text-link">
                Jadvalni ochish <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </section>
        <section className="card weekly-card">
          <div className="dashboard-section-head">
            <div>
              <h3>Haftalik faollik</h3>
              <p>Rejalashtirilgan darslar soni</p>
            </div>
            <Link className="text-link" to="/admin/report">Hisobot <ArrowRight size={14} /></Link>
          </div>
          <div className="weekly-total">
            {loading ? '…' : (data?.lessons.length ?? '—')}
            <span>ta dars / hafta</span>
          </div>
          <div
            className="week-chart"
            role="img"
            aria-label={days
              .map((d) => `${d.label}: ${d.count} ta dars`)
              .join('; ')}
          >
            {days.map((d) => (
              <div
                className={`chart-column ${d.date === today ? 'is-today' : ''}`}
                key={d.date}
              >
                <span>{loading ? '—' : d.count}</span>
                <div className="chart-track">
                  <div
                    style={{
                      height: `${loading ? 0 : (d.count / max) * 100}%`,
                    }}
                  />
                </div>
                <span>{d.label.slice(0, 3)}</span>
              </div>
            ))}
          </div>
          <div className="chart-caption">
            <span className="chart-dot" /> Joriy hafta{' '}
            <span>{formatDateUZ(weekStart)}</span>
          </div>
        </section>
      </div>
      <h3 className="section-title">Tezkor amallar</h3>
      <div className="quick-grid">
        {quickLinks.map(({ to, icon: Icon, title, note, color }) => (
          <Link className={`quick-card quick-${color}`} to={to} key={to}>
            <span className="quick-icon">
              <Icon size={21} />
            </span>
            <div>
              <strong>{title}</strong>
              <span>{note}</span>
            </div>
            <ArrowRight size={17} className="quick-arrow" />
          </Link>
        ))}
      </div>
    </div>
  )
}
