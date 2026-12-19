import { useEffect, useMemo, useState } from 'react'
import { GraduationCap, Search, UsersRound } from 'lucide-react'
import client from '../api/client.js'
import useRealtimeRevision from '../useRealtimeRevision.js'
import './mentees.css'

export default function MenteesPanel({ compact = false }) {
  const [data, setData] = useState({ groups: [], total: 0 })
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const revision = useRealtimeRevision()

  useEffect(() => {
    let active = true
    client.get('/teacher/mentees').then(response => {
      if (active) setData(response.data)
    }).catch(err => {
      if (active) setError(err.response?.data?.message || 'Shogirdlarni yuklab bo‘lmadi')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])

  const rows = useMemo(() => data.groups.flatMap(group => group.students.map(student => ({ ...student, group }))), [data.groups])
  const filtered = rows.filter(row => `${row.fullName} ${row.group.name}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  const today = new Date()
  const academicStart = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1

  return <section className={`mentees-panel ${compact ? 'is-compact' : ''}`}>
    <div className="mentees-head"><div className="mentees-icon"><GraduationCap size={24}/></div><div><span className="mentees-kicker">USTOZ · SHOGIRD</span><h2>Mening shogirdlarim</h2><p>Biriktirilgan guruhlaringizdagi talabalar</p></div><div className="mentees-total"><UsersRound size={18}/><strong>{data.total}</strong><span>talaba</span></div></div>
    <div className="mentees-toolbar"><div><span>O‘quv yili</span><strong>{academicStart}–{academicStart + 1}</strong></div><div><span>Biriktirilgan guruhlar</span><strong>{data.groups.length} ta</strong></div>{!compact && <label className="mentees-search"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Talaba yoki guruhni qidiring" aria-label="Shogirdlarni qidirish"/></label>}</div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {loading ? <div className="page-loading">Shogirdlar yuklanmoqda…</div> : !data.groups.length ? <div className="mentees-empty"><GraduationCap size={30}/><strong>Hali guruh biriktirilmagan</strong><span>Administrator guruhni tahrirlash orqali sizni ustoz etib tayinlasa, talabalar shu yerda ko‘rinadi.</span></div> : <div className="mentees-table-wrap"><table className="mentees-table"><thead><tr><th>№</th><th>Shogird (talaba) F.I.Sh.</th><th>Guruh</th><th>Ta’lim shakli</th><th>Biriktirilgan sana</th></tr></thead><tbody>{filtered.map((row, index) => <tr key={row._id}><td>{index + 1}</td><td><strong>{row.fullName}</strong></td><td><span className="mentees-group">{row.group.name}</span></td><td>{row.group.educationType || '—'}</td><td>{row.group.mentorAssignedAt ? new Date(row.group.mentorAssignedAt).toLocaleDateString('uz-UZ') : '—'}</td></tr>)}</tbody></table>{!filtered.length && <p className="mentees-no-match">Qidiruv bo‘yicha shogird topilmadi.</p>}</div>}
  </section>
}
