import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownUp, Maximize, Pencil, Search, X } from 'lucide-react'
import client from '../../api/client.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { useConfirm } from '../../components/ConfirmProvider.jsx'
import useRealtimeRevision from '../../useRealtimeRevision.js'
import SubjectDetails from './SubjectDetails.jsx'
import './subjects.css'

const currentSemester = () => {
  const [yearText, monthText] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit' }).format(new Date()).split('-')
  const year = Number(yearText), month = Number(monthText)
  return `${month === 1 ? year - 1 : year}-${month >= 9 || month === 1 ? 'fall' : 'spring'}`
}

export default function DepartmentSubjects() {
  const { user } = useAuth()
  const confirm = useConfirm()
  const revision = useRealtimeRevision()
  const [semester, setSemester] = useState(currentSemester)
  const [departmentId, setDepartmentId] = useState(user?.department?._id || '')
  const [query, setQuery] = useState('')
  const [data, setData] = useState({ rows: [], departments: [], teachers: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [detail, setDetail] = useState(null)
  const [teacherId, setTeacherId] = useState('')
  const [teacherQuery, setTeacherQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [pageSize, setPageSize] = useState(25)
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState({ key: 'name', direction: 1 })
  const panelRef = useRef(null)
  const year = Number(semester.slice(0, 4))
  const semesterOptions = [year - 1, year, year + 1].flatMap(value => [
    { value: `${value}-fall`, label: `${value}–${value + 1} Kuzgi semestr` },
    { value: `${value}-spring`, label: `${value} Bahorgi semestr` },
  ])

  useEffect(() => {
    let active = true
    setLoading(true)
    client.get('/department-subjects', { params: { semester, ...(departmentId ? { departmentId } : {}) } })
      .then(response => { if (active) { setData(response.data); setError('') } })
      .catch(err => { if (active) setError(err.response?.data?.message || 'Kafedra fanlari yuklanmadi') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [semester, departmentId, revision])

  const rows = useMemo(() => data.rows.filter(row =>
    `${row.name} ${row.nameRu} ${row.nameEn} ${row.code} ${row.department}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [data.rows, query])
  const teachers = data.teachers.filter(teacher =>
    String(teacher.departmentId) === String(editing?.departmentId) &&
    teacher.fullName.toLocaleLowerCase().includes(teacherQuery.toLocaleLowerCase()))
  const sortedRows = useMemo(() => [...rows].sort((a, b) => {
    const left = sort.key === 'responsible' ? a.responsible?.fullName : a[sort.key]
    const right = sort.key === 'responsible' ? b.responsible?.fullName : b[sort.key]
    return sort.direction * (typeof left === 'number' ? left - right : String(left || '').localeCompare(String(right || ''), 'uz'))
  }), [rows, sort])
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  useEffect(() => { setPage(1) }, [query, departmentId, semester, pageSize])
  useEffect(() => {
    if (!editing) return
    const close = event => { if (event.key === 'Escape' && !saving) setEditing(null) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [editing, saving])
  const changeSort = key => setSort(previous => ({ key, direction: previous.key === key ? -previous.direction : 1 }))
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await panelRef.current?.requestFullscreen()
    } catch { setError('Brauzer to‘liq ekran rejimini ocholmadi.') }
  }

  const openEdit = row => {
    if (!row.canEdit) return
    setEditing(row)
    setTeacherId(row.responsible?.id || '')
    setTeacherQuery('')
    setError('')
  }
  const save = async event => {
    event.preventDefault()
    if (!editing || saving) return
    const selected = data.teachers.find(item => String(item.id) === teacherId)
    if (!await confirm({ title: 'Fan mas’ulini o‘zgartirish?', message: `${editing.name} fani uchun mas’ul: ${selected?.fullName || 'biriktirilmagan'}. Saqlansinmi?`, action: 'Ha, saqlash' })) return
    setSaving(true)
    try {
      const response = await client.put(`/department-subjects/${editing.id}/responsible`, { teacherId: teacherId || null })
      setData(previous => ({ ...previous, rows: previous.rows.map(row => row.id === editing.id ? { ...row, responsible: response.data.responsible } : row) }))
      setEditing(null)
      setError('')
    } catch (err) { setError(err.response?.data?.message || 'Mas’ulni saqlab bo‘lmadi') }
    finally { setSaving(false) }
  }

  const columns = [
    ['name', 'Fan nomi'], ['nameRu', 'Ruscha nomi'], ['nameEn', 'Inglizcha nomi'],
    ['department', 'Kafedra nomi'], [null, 'Resurslar soni'], [null, 'O‘quv rejalari soni'],
    [null, 'Fan dasturi soni'], ['syllabusCount', 'Sillabus soni'],
    ['topicCount', 'Mavzu soni'], ['topicResourceCount', 'Mavzu resurslari soni'],
    ['responsible', 'Mas’ul'], [null, 'Tahrirlash'],
  ]
  const countLink = (row, key, description) => <button type="button" className="dept-table-link" title={description} onClick={() => setDetail(row.id)}>{row[key] ?? 0}</button>
  const unavailable = <span className="dept-unavailable" title="Bu ma’lumot bazada mavjud emas">—</span>

  return <div className="dept-subjects-page" ref={panelRef}>
    <section className="dept-subjects-panel" aria-labelledby="department-subjects-title">
      <header className="dept-subjects-bar"><h1 id="department-subjects-title">Kafedra Fanlari</h1></header>
      <div className="dept-subjects-content">
        <div className="dept-subjects-filters">
          <label>Semestr<select value={semester} onChange={event => setSemester(event.target.value)}>{semesterOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label>Kafedra<select value={departmentId} onChange={event => setDepartmentId(event.target.value)}><option value="">Barcha kafedralar</option>{data.departments.map(department => <option key={department._id} value={department._id}>{department.name}</option>)}</select></label>
        </div>
        <div className="dept-subjects-toolbar">
          <label>Sahifada <select aria-label="Sahifadagi yozuvlar soni" value={pageSize} onChange={event => setPageSize(Number(event.target.value))}>{[10, 25, 50, 100].map(size => <option key={size}>{size}</option>)}</select> ta yozuv</label>
          <div className="dept-subjects-tools"><label>Qidirish: <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="qidiruv so‘zi"/></label><button type="button" className="dept-fullscreen" aria-label="To‘liq ekran rejimi" title="To‘liq ekran rejimi" onClick={fullscreen}><Maximize size={16}/></button></div>
        </div>
        {error && !editing && <div className="form-error" role="alert">{error}</div>}
        <div className="dept-subjects-table-wrap" tabIndex={0} aria-label="Kafedra fanlari jadvali">
          <table className="dept-subjects-table" aria-busy={loading}>
            <thead><tr><th scope="col" className="dept-row-number">N</th>{columns.map(([key, label], index) => <th key={label} scope="col" className={index >= 4 && index <= 9 ? 'dept-count-column' : ''} aria-sort={key && sort.key === key ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}>{key ? <button type="button" onClick={() => changeSort(key)}>{label}<ArrowDownUp size={12}/></button> : label}</th>)}</tr></thead>
            <tbody>{loading ? <tr><td colSpan={13} className="dept-table-empty" role="status">Fanlar yuklanmoqda…</td></tr> : visibleRows.length ? visibleRows.map((row, index) => <tr key={row.id}>
              <td className="dept-row-number">{(currentPage - 1) * pageSize + index + 1}</td>
              <td><button type="button" className="dept-table-link dept-subject-name" onClick={() => setDetail(row.id)}>{row.name}</button>{row.code && <small className="dept-subject-code">{row.code}</small>}</td>
              <td>{row.nameRu || '—'}</td><td>{row.nameEn || '—'}</td><td>{row.department || '—'}</td>
              <td className="dept-count-cell">{unavailable}</td><td className="dept-count-cell">{unavailable}</td><td className="dept-count-cell">{unavailable}</td>
              <td className="dept-count-cell">{countLink(row, 'syllabusCount', 'Yuklangan sillabusni ko‘rish')}</td>
              <td className="dept-count-cell">{countLink(row, 'topicCount', 'Tasdiqlangan ochiq dars mavzularini ko‘rish')}</td>
              <td className="dept-count-cell">{countLink(row, 'topicResourceCount', 'Tasdiqlangan ochiq dars bayonnomalari')}</td>
              <td className="dept-responsible-cell">{row.responsible?.fullName || '—'}</td>
              <td className="dept-count-cell"><button type="button" className="dept-edit-button" disabled={!row.canEdit} title={row.canEdit ? 'Mas’ul o‘qituvchini tahrirlash' : 'Faqat o‘z kafedrangiz fanini tahrirlashingiz mumkin'} aria-label={`${row.name}: mas’ulni tahrirlash`} onClick={() => openEdit(row)}><Pencil size={15}/></button></td>
            </tr>) : <tr><td colSpan={13} className="dept-table-empty">Jadvalda ma’lumot yo‘q</td></tr>}</tbody>
          </table>
        </div>
        <div className="dept-subjects-pagination"><span>{rows.length ? `${rows.length} ta yozuvdan ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, rows.length)} ko‘rsatilmoqda` : '0 ta yozuv'}</span><nav aria-label="Jadval sahifalari"><button disabled={currentPage === 1} onClick={() => setPage(1)}>Birinchi</button><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Oldingi</button><span aria-current="page">{currentPage}</span><button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Keyingi</button><button disabled={currentPage === pageCount} onClick={() => setPage(pageCount)}>Oxirgi</button></nav></div>
        <p className="dept-table-note">Mavzu va mavzu resurslari soni tasdiqlangan ochiq darslar va ularning bayonnomalari bo‘yicha ko‘rsatilgan. “—” — ma’lumot mavjud emas.</p>
      </div>
    </section>
    {editing && <div className="dept-subject-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setEditing(null) }}>
      <form className="dept-subject-modal dept-responsible-modal" onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="responsible-title">
        <header><div><h2 id="responsible-title">Mas’ul o‘qituvchini biriktirish</h2><p>{editing.name}</p></div><button type="button" aria-label="Yopish" onClick={() => setEditing(null)} disabled={saving}><X size={20}/></button></header>
        <label className="dept-responsible-label" htmlFor="responsible-teacher">Mas’ul</label>
        <div className="dept-teacher-picker">
          <label className="dept-subject-teacher-search"><Search size={16}/><input autoFocus aria-label="Mas’ul o‘qituvchini qidirish" value={teacherQuery} onChange={event => setTeacherQuery(event.target.value)} placeholder="O‘qituvchini qidiring…"/></label>
          <select id="responsible-teacher" size={Math.min(7, Math.max(3, teachers.length + 1))} value={teacherId} onChange={event => setTeacherId(event.target.value)} disabled={saving}>
            <option value="">Tanlanmagan</option>{teachers.map(teacher => <option key={teacher.id} value={String(teacher.id)}>{teacher.fullName}</option>)}
          </select>
          {!teachers.length && <p className="dept-teacher-empty">Qidiruvga mos faol o‘qituvchi topilmadi.</p>}
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <footer><button type="button" className="btn btn-outline" disabled={saving} onClick={() => setEditing(null)}>Bekor qilish</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saqlanmoqda…' : 'Saqlash'}</button></footer>
      </form>
    </div>}
    {detail && <SubjectDetails subjectId={detail} semester={semester} onClose={() => setDetail(null)}/>}
  </div>
}