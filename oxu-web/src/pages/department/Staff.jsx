import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Building2, CalendarClock, Search, UsersRound } from 'lucide-react'
import client from '../../api/client.js'
import { useAuth } from '../../context/AuthContext.jsx'
import useRealtimeRevision from '../../useRealtimeRevision.js'
import './staff.css'

function currentSemester() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit' }).format(new Date()).split('-')
  const year = Number(parts[0]), month = Number(parts[1])
  return `${month === 1 ? year - 1 : year}-${month >= 9 || month === 1 ? 'fall' : 'spring'}`
}

function formatLastLogin(value) {
  if (!value) return 'Hali kirmagan'
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]))
  return `${parts.day}.${parts.month}.${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`
}

export default function Staff() {
  const { user } = useAuth()
  const revision = useRealtimeRevision()
  const [departmentId, setDepartmentId] = useState(user?.department?._id || '')
  const [semester, setSemester] = useState(currentSemester)
  const [query, setQuery] = useState('')
  const [data, setData] = useState({ departments: [], rows: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const year = Number(semester.slice(0, 4))
  const semesterOptions = [year - 1, year, year + 1].flatMap(value => [{ value: `${value}-fall`, label: `${value}–${value + 1} Kuzgi semestr` }, { value: `${value}-spring`, label: `${value} Bahorgi semestr` }])

  useEffect(() => {
    let active = true
    setLoading(true)
    client.get('/teacher/department-staff', { params: { semester, ...(departmentId ? { departmentId } : {}) } })
      .then(response => { if (active) { setData(response.data); setError('') } })
      .catch(err => { if (active) setError(err.response?.data?.message || 'O‘qituvchilar hisobotini yuklab bo‘lmadi') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [semester, departmentId, revision])

  const rows = useMemo(() => data.rows.filter(row => `${row.fullName} ${row.department?.name || ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [data.rows, query])
  const totalHours = data.rows.reduce((sum, row) => sum + row.total, 0)
  return <div className="staff-page">
    <header className="staff-hero"><span className="staff-kicker">KAFEDRA BOSHQARUVI</span><h1>Kafedra o‘qituvchilari</h1><p>O‘qituvchilar, fanlar va tanlangan semestrdagi jadval yuklamasi.</p><div className="staff-hero-stats"><span><UsersRound size={17}/><strong>{data.rows.length}</strong> o‘qituvchi</span><span><CalendarClock size={17}/><strong>{totalHours}</strong> akademik soat</span></div></header>
    <section className="staff-panel"><div className="staff-filters"><label><span>Semestr</span><select className="form-control" value={semester} onChange={event => setSemester(event.target.value)}>{semesterOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label><span>Kafedra</span><select className="form-control" value={departmentId} onChange={event => setDepartmentId(event.target.value)}><option value="">Barcha kafedralar</option>{data.departments.map(department => <option key={department._id} value={department._id}>{department.name}</option>)}</select></label><label className="staff-search"><span>Qidirish</span><div><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="F.I.Sh. yoki kafedra"/></div></label></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <p className="page-loading">Ma’lumotlar yuklanmoqda…</p> : <><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>№</th><th>O‘qituvchi</th><th>Kafedra</th><th>Lavozim</th><th>Fanlar</th><th>Jami soat</th><th>Ma’ruza</th><th>Amaliyot</th><th>Laboratoriya</th><th>Oxirgi kirish (Toshkent)</th><th>Jadval</th></tr></thead><tbody>{rows.map((row, index) => <tr key={row.id}><td>{index + 1}</td><td><strong>{row.fullName}</strong><small>#{String(row.id).slice(-6).toUpperCase()}</small></td><td>{row.department?.name || 'Biriktirilmagan'}</td><td>{row.role === 'department_head' ? 'Kafedra mudiri' : 'O‘qituvchi'}</td><td>{row.subjectCount}</td><td><b className="staff-hours">{row.total}</b></td><td>{row.lecture}</td><td>{row.practice}</td><td>{row.laboratory}</td><td>{formatLastLogin(row.lastLoginAt)}</td><td><Link className="staff-schedule-link" to={`/department-head/staff/${row.id}/schedule`}>Bo‘sh vaqtlari →</Link></td></tr>)}</tbody></table></div>{!rows.length && <div className="staff-empty"><BookOpen size={24}/><span>{query ? 'Qidiruv bo‘yicha o‘qituvchi topilmadi.' : 'Tanlangan kafedrada o‘qituvchi yo‘q.'}</span></div>}<p className="staff-note">Soatlar jadvalga kiritilgan darslardan hisoblanadi: 1 para = 2 akademik soat. Dars kiritilmagan bo‘lsa, 0 ko‘rsatiladi.</p></>}
    </section>
  </div>
}
