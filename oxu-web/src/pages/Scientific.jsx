import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ChevronRight, Download, FileText, FlaskConical, Plus, Search, TrendingDown, Wallet, X } from 'lucide-react'
import client from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useConfirm } from '../components/ConfirmProvider.jsx'
import useRealtimeRevision from '../useRealtimeRevision.js'
import './scientific.css'

const money = n => Number(n || 0).toLocaleString('uz-UZ')
const labels = { approved: 'Tasdiqlangan', pending: 'Tekshiruvda', rejected: 'Rad etilgan' }
const penaltyCategories = [
  ['pedagogical', 'Pedagogik etishmovchilik'],
  ['e_otm', 'E-OTM faoliyati'],
  ['professor', 'Professor / dotsent faoliyati'],
  ['lessons', 'Dars mashg‘ulotlari'],
  ['nb_platform', 'NB platformasi / LMS'],
  ['mentoring', 'Ustoz-shogird'],
  ['open_lesson', 'Ochiq / sayyor dars'],
]
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())
const empty = () => ({ category: 'social', title: '', description: '', url: '', date: today() })

export default function Scientific() {
  const { user } = useAuth(), confirm = useConfirm(), revision = useRealtimeRevision()
  const reviewer = ['admin', 'scientific'].includes(user.role)
  const root = user.role === 'admin' ? '/admin' : '/scientific'
  const [month, setMonth] = useState(today().slice(0, 7)), [data, setData] = useState({ rows: [], positions: {}, categories: {} })
  const [query, setQuery] = useState(''), [department, setDepartment] = useState(''), [selected, setSelected] = useState(null)
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [refresh, setRefresh] = useState(0), [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false), [form, setForm] = useState(empty), [reviewing, setReviewing] = useState(null), [note, setNote] = useState('')
  const [pdf, setPdf] = useState(null)
  const [grantOpen, setGrantOpen] = useState(false)
  const [penaltyOpen, setPenaltyOpen] = useState(false)
  const [grantForm, setGrantForm] = useState({ category: 'social', title: '', description: '', url: '', date: today(), month: today().slice(0, 7) })
  const [penaltyForm, setPenaltyForm] = useState({ category: 'pedagogical', percent: '5', reason: '' })
  const [actionTeacher, setActionTeacher] = useState(null)
  const detailRef = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    client.get('/scientific/report', { params: { month }, signal: controller.signal }).then(r => { setData(r.data); setError('') }).catch(e => { if (!controller.signal.aborted) setError(e.response?.data?.message || 'Hisobot yuklanmadi') }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [month, refresh, revision])
  useEffect(() => { const timer = setInterval(() => setRefresh(n => n + 1), 30000); return () => clearInterval(timer) }, [])
  useEffect(() => {
    if (!selected || !detailRef.current) return
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [selected])
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf.url) }, [pdf])
  const rows = data.rows.filter(r => (!department || r.department === department) && r.fullName.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  const row = data.rows.find(r => r.id === selected) || (!reviewer ? data.rows[0] : null)
  const salary = r => r.finalized || r
  const total = rows.reduce((n, r) => n + salary(r).totalSalary, 0)
  const pending = rows.reduce((n, r) => n + r.works.filter(w => w.status === 'pending').length, 0)
  async function act(fn) { setBusy(true); setError(''); try { await fn(); setRefresh(n => n + 1) } catch (e) { setError(e.response?.data?.message || e.message || 'Amal bajarilmadi') } finally { setBusy(false) } }
  async function finalize(r) {
    if (!await confirm({ title: 'Oylik hisobini yakunlash?', message: `${r.fullName}: ${month} uchun ${money(r.totalSalary)} so‘m. Tasdiqlangan hisob shu oy uchun saqlanadi.`, action: 'Hisobni tasdiqlash' })) return
    act(() => client.post(`/scientific/salary/${r.id}/finalize`, { month }))
  }
  const submit = event => { event.preventDefault(); act(async () => { await client.post('/scientific/works', form); setAdding(false); setForm(empty()) }) }
  const review = status => act(async () => { await client.put(`/scientific/works/${reviewing.id}/review`, { status, reviewNote: note }); setReviewing(null); setNote('') })
  const openGrant = (teacher = row) => {
    if (!teacher) return
    setActionTeacher(teacher)
    const currentMonth = today().slice(0, 7)
    const defaultDay = month === currentMonth ? today().slice(8, 10) : '28'
    setGrantForm({ category: 'social', title: '', description: '', url: '', date: `${month}-${defaultDay}`, month })
    setGrantOpen(true)
  }
  const grantBonus = event => {
    event.preventDefault()
    if (!actionTeacher) return
    act(async () => {
      await client.post(`/scientific/works/${actionTeacher.id}/grant`, grantForm)
      setGrantOpen(false)
      setGrantForm({ category: 'social', title: '', description: '', url: '', date: `${month}-01`, month })
    })
  }
  const addPenalty = event => {
    event.preventDefault()
    if (!actionTeacher) return
    act(async () => {
      await client.post('/scientific/penalties', { teacherId: actionTeacher.id, month, category: penaltyForm.category, percent: 5, points: 0, reason: penaltyForm.reason })
      setPenaltyOpen(false)
      setPenaltyForm({ category: 'pedagogical', percent: '5', reason: '' })
    })
  }
  const evidence = work => act(async () => {
    const { data: file } = await client.get(`/scientific/evidence/${work.source}/${work.id}`)
    if (!file.data.startsWith('data:application/pdf;base64,')) throw new Error('PDF formati noto‘g‘ri')
    const bytes = Uint8Array.from(atob(file.data.split(',')[1]), c => c.charCodeAt(0))
    setPdf({ name: file.name, url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) })
  })
  return <div className="science-page">
    <header className="science-hero"><div><span><FlaskConical size={15}/> {reviewer ? 'ILMIY BO‘LIM' : 'MENING OYLIK HISOBOTIM'}</span><h1>{reviewer ? 'Mehnat, natija va oylik hisob' : 'Bajarilgan ishlar va maosh'}</h1><p>Har bir ustama — bajarilgan ish va tasdiqlangan dalil asosida.</p></div><label>Hisobot oyi<input type="month" value={month} onChange={e => { if (e.target.value) { setMonth(e.target.value); setSelected(null) } }}/></label></header>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!reviewer && row && <section className="teacher-salary-panel" aria-label="Oylik maosh hisoboti">
      <div className="teacher-salary-head"><span>{row.configured ? 'Lavozim va oylik maosh' : 'Lavozim belgilanmagan'}</span><strong>{row.positionLabel}</strong></div>
      <div className="teacher-salary-grid">
        <article><small>Bazaviy maosh</small><strong>{money(salary(row).baseSalary)} <i>so‘m</i></strong></article>
        <article><small>Ustama foizi</small><strong className="teacher-salary-plus">+{salary(row).bonusPercent}%</strong></article>
        <article><small>Ustama summasi</small><strong className="teacher-salary-plus">+{money(salary(row).bonusAmount)} <i>so‘m</i></strong></article>
        <article><small>Jarima foizi</small><strong className="teacher-salary-minus">-{salary(row).penaltyPercent || 0}%</strong></article>
        <article><small>Jarima summasi</small><strong className="teacher-salary-minus">-{money(salary(row).penaltyAmount || 0)} <i>so‘m</i></strong></article>
        <article className="teacher-salary-total-card"><small>Jami oylik</small><strong>{money(salary(row).totalSalary)} <i>so‘m</i></strong></article>
      </div>
      {!row.configured && <p className="form-error">Administrator lavozim belgilanmaguncha bazaviy maosh 0 so‘m ko‘rsatiladi.</p>}
    </section>}
    <div className="science-stats"><article><small>{reviewer ? 'Xodimlar' : 'Lavozim'}</small><strong>{reviewer ? rows.length : row?.positionLabel || '—'}</strong><span>{reviewer ? 'o‘qituvchi va kafedra mudiri' : `${row?.annualHours || 0} soat / yil`}</span></article><article><small>Hisoblangan maosh</small><strong>{money(total)} <i>so‘m</i></strong><span>bazaviy maosh + ustamalar</span></article><article><small>Ko‘rib chiqish kerak</small><strong>{pending}</strong><span>ta ish tekshiruvda</span></article><article><small>Ustama chegarasi</small><strong>35%</strong><span>6 ta yo‘nalish bo‘yicha</span></article></div>
    <div className="science-rule"><Wallet size={20}/><div><strong>Yakuniy hisob = bazaviy maosh + bazaviy maosh × tasdiqlangan ustamalar foizi</strong><p>Har bir yo‘nalish oyiga bir marta hisoblanadi. Bu summa ushlanmalardan oldingi hisobdir. Yuklama kalendar yil bo‘yicha, davomat olingan 1 para = 2 akademik soat. Soatga bog‘liq maosh kamaytirish qo‘llanmagan.</p></div></div>
    <details className="science-rates"><summary>Lavozimlar, bazaviy maosh va yillik yuklama</summary><div>{Object.entries(data.positions).map(([key, p]) => <article key={key}><b>{p.label}</b><strong>{money(p.salary)} so‘m</strong><span>{p.annualHours} soat / yil</span></article>)}</div></details>
    {reviewer ? <section className="science-card"><div className="science-toolbar"><h2>Xodimlarning oylik natijalari</h2><label><Search size={16}/><input placeholder="Xodimni qidiring" value={query} onChange={e => setQuery(e.target.value)}/></label><select value={department} onChange={e => setDepartment(e.target.value)}><option value="">Barcha kafedralar</option>{[...new Set(data.rows.map(r => r.department))].map(d => <option key={d}>{d}</option>)}</select></div><div className="science-table-wrap"><table><thead><tr><th>Xodim / kafedra</th><th>Lavozim</th><th>Baza</th><th>Oy / yil soati</th><th>Ustama foizi</th><th>Ustama puli</th><th>Minus ball</th><th>Yakuniy maosh</th><th>Holat</th><th>Amallar</th><th/></tr></thead><tbody>{rows.map(r => {
      const penalties = r.finalized?.penalties || r.penalties || []
      const penaltyPoints = penalties.reduce((sum, p) => sum + Number(p.points || 0), 0)
      const penaltyPercent = penalties.reduce((sum, p) => sum + Number(p.percent || 0), 0)
      return <tr key={r.id} className={row?.id === r.id ? 'selected' : ''} onClick={() => setSelected(r.id)}><td><button type="button" className="science-teacher-name" onClick={e => { e.stopPropagation(); setSelected(r.id) }}><b>{r.fullName}</b><small>{r.department}{!r.active && ' · Faolsiz'}</small></button></td><td>{salary(r).positionLabel}</td><td>{money(salary(r).baseSalary)}</td><td>{r.monthlyHours} / {r.annualCompletedHours}<small>yillik me’yor {salary(r).annualHours}</small></td><td><button type="button" className="science-change-trigger" onClick={e => { e.stopPropagation(); setSelected(r.id) }}><span className="science-percent">+{salary(r).bonusPercent}%</span></button></td><td><button type="button" className="science-change-trigger" onClick={e => { e.stopPropagation(); setSelected(r.id) }}><b className="science-money-plus">+{money(salary(r).bonusAmount)}</b></button></td><td>{(penaltyPoints || penaltyPercent) ? <button type="button" className="science-change-trigger" onClick={e => { e.stopPropagation(); setSelected(r.id) }}><span className="science-minus-summary" title={penalties.map(p => p.reason).join(' · ')}>{penaltyPercent ? `−${penaltyPercent}%` : `−${penaltyPoints} ball`}<small>{penalties.length} ta sabab</small></span></button> : <span className="science-minus-empty">—</span>}</td><td><b>{money(salary(r).totalSalary)}</b></td><td>{r.finalized ? <span className="science-badge approved">Yakunlangan</span> : <span className="science-badge pending">Hisoblanmoqda</span>}</td><td onClick={e => e.stopPropagation()}><div className="science-row-actions">{!r.finalized && r.active && <><button type="button" className="science-add-bonus" onClick={() => openGrant(r)}><Plus size={14}/> Ustama</button><button type="button" className="science-minus-ball" onClick={() => { setActionTeacher(r); setPenaltyOpen(true) }}><TrendingDown size={14}/> Minus ball</button></>}<button className="science-open" onClick={() => setSelected(r.id)} aria-label={`${r.fullName}: batafsil`}><ChevronRight size={18}/></button></div></td><td/></tr>
    })}</tbody></table></div>{!rows.length && <p className="science-empty">{loading ? 'Yuklanmoqda…' : 'Xodim topilmadi.'}</p>}</section> : <button className="btn btn-primary" onClick={() => setAdding(true)} disabled={!!row?.finalized}><Plus size={16}/><span>{row?.finalized ? 'Bu oy hisoboti yakunlangan' : 'Ustama uchun ish qo‘shish'}</span></button>}
    {row && <section ref={detailRef} className="science-card science-detail"><div className="science-toolbar"><div><h2>{row.fullName}</h2><p>{month} · {row.department}</p></div><div className="science-detail-actions">{reviewer && !row.finalized && <><button className="btn btn-success" type="button" disabled={busy || !row.active} onClick={() => openGrant(row)}><Plus size={16}/> Ustama qo‘shish</button><button className="btn btn-danger-soft" type="button" disabled={busy || !row.active} onClick={() => { setActionTeacher(row); setPenaltyOpen(true) }}><TrendingDown size={16}/> Minus ball berish</button></>}{reviewer && !row.finalized && <button className="btn btn-primary" disabled={busy || !row.configured || !row.active || row.works.some(w => w.status === 'pending')} onClick={() => finalize(row)}><CheckCircle2 size={16}/> Hisobni yakunlash</button>}{row.finalized && <span className="science-badge approved">{row.finalized.by} tasdiqlagan · {new Date(row.finalized.at).toLocaleString('uz-UZ')}</span>}</div></div>
      {!row.configured && <p className="form-error">Admin foydalanuvchini tahrirlab lavozimini belgilashi kerak.</p>}
      <div className="science-bonuses">{salary(row).bonuses.map(b => <article key={b.key} className={b.earned ? 'earned' : ''}><div><strong>{b.label}</strong><span>+{b.percent}%</span></div><b>{b.earned ? `+${money(b.amount)}` : '0 so‘m'}</b><small>{b.count} ta tasdiqlangan ish · {b.earned ? 'Ustama hisoblandi' : 'Hali bajarilmagan'}</small></article>)}</div><div className="science-salary-total"><span>Bazaviy maosh</span><b>{money(salary(row).baseSalary)}</b><span className="science-plus">+ ustamalar</span><b className="science-money-plus">+{money(salary(row).bonusAmount)}</b><span className="science-minus">- jarima</span><b className="science-money-minus">-{money(salary(row).penaltyAmount || 0)}</b><span>Jami oylik</span><strong>{money(salary(row).totalSalary)}</strong></div>
      <p className="science-help">Maqola — chop etilgan oy va tasdiq; ochiq/sayyor dars — dars oyi va tasdiqlangan bayonnoma; LMS — PDF yuklangan oy. Ustoz-shogird, ijtimoiy faollik va mas’uliyat uchun ish hisoboti tasdiqlanadi.</p>
      <h3>Ustama va minus ball ro‘yxati <span className="science-change-count">{(row.finalized?.works || row.works).filter(w => w.status === 'approved').length + (row.finalized?.penalties || row.penalties || []).length} ta o‘zgarish</span></h3>
      <div className="science-change-table-wrap">
        <table className="science-change-table">
          <thead><tr><th>Tur</th><th>O‘zgarish</th><th>Yo‘nalish</th><th>Ish / sababi</th><th>Dalil</th><th>Sana</th></tr></thead>
          <tbody>
            {(row.finalized?.works || row.works).filter(w => w.status === 'approved').map(w => {
              const bonus = (row.finalized?.bonuses || salary(row).bonuses || []).find(b => b.key === w.category)
              if (!bonus) return null
              return <tr className="science-change-plus" key={`plus-${w.source}-${w.id}`}>
                <td><span className="change-kind plus">Ustama</span></td>
                <td><b>+{bonus.percent}%</b></td>
                <td><strong>{bonus.label}</strong></td>
                <td><strong>{w.title}</strong><small>{w.description || w.note || 'Tasdiqlangan ish'}</small></td>
                <td>{w.url ? <a className="science-change-link" href={w.url} target="_blank" rel="noreferrer">Dalilni ochish ↗</a> : w.source === 'document' || w.source === 'open_lesson' || w.source === 'lms' ? <button type="button" className="science-change-link" onClick={() => evidence(w)}>PDFni ko‘rish</button> : '—'}</td>
                <td>{String(w.date).slice(0, 10)}</td>
              </tr>
            })}
            {(row.finalized?.penalties || row.penalties || []).map(p => <tr className="science-change-minus" key={p.id}>
              <td><span className="change-kind minus">{p.percent ? 'Minus ustama' : 'Minus ball'}</span></td>
              <td><b>{p.percent ? `-${p.percent}%` : `-${p.points} ball`}</b></td>
              <td><strong>{p.category ? (penaltyCategories.find(([key]) => key === p.category)?.[1] || 'KPI kamchiligi') : 'KPI kamchiligi'}</strong></td>
              <td><strong>{p.reason}</strong>{p.by && <small>{p.by} tomonidan berilgan</small>}</td>
              <td>—</td>
              <td>{p.at ? new Date(p.at).toLocaleDateString('uz-UZ') : '—'}</td>
            </tr>)}
          </tbody>
        </table>
        {!(row.finalized?.works || row.works).some(w => w.status === 'approved') && !(row.finalized?.penalties || row.penalties || []).length && <p className="science-empty">Hozircha qo‘shimcha ustama yoki minus ball yo‘q.</p>}
      </div>
      <h3>{row.finalized ? 'Yakunlangan hisobga kirgan ishlar' : 'Oy davomida bajarilgan ishlar'}</h3><div className="science-work-list">{(row.finalized?.works || row.works).map(w => <article key={`${w.source}-${w.id}`}><div className="science-work-icon"><FileText size={20}/></div><div className="science-work-info"><small>{data.categories[w.category]?.label || 'Boshqa ilmiy ish'} · {String(w.date).slice(0, 10)}</small><strong>{w.title}</strong>{w.description && <p>{w.description}</p>}{w.note && <p className="science-note">Izoh: {w.note}</p>}</div><span className={`science-badge ${w.status}`}>{labels[w.status]}</span><div className="science-work-actions">{w.url ? <a href={w.url} target="_blank" rel="noreferrer">Dalilni ochish ↗</a> : <button disabled={busy} onClick={() => evidence(w)}>PDFni ko‘rish</button>}{reviewer && !row.finalized && (w.source === 'manual' ? <button disabled={busy} onClick={() => { setReviewing(w); setNote(w.note || '') }}>Ko‘rib chiqish</button> : w.source === 'document' || w.source === 'open_lesson' ? <Link to={`${root}/${w.source === 'document' ? 'documents' : 'open-lessons'}`}>Tekshirish →</Link> : null)}</div></article>)}{!row.works.length && <p className="science-empty">Bu oy uchun hali ish kiritilmagan.</p>}</div>
    </section>}
    {adding && <div className="science-overlay"><form className="science-dialog" onSubmit={submit}><header><h2>Bajarilgan ish hisoboti</h2><button type="button" onClick={() => setAdding(false)}><X/></button></header><p>Quyidagi yo‘nalishlardan birini tanlang; tanlangan ustama foizi hisobga qo‘shiladi.</p>{error && <p className="form-error">{error}</p>}    <label>Yo‘nalish<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{Object.entries(data.categories).map(([key, c]) => <option key={key} value={key}>{c.label} · +{c.percent}%</option>)}</select></label><label>Ish nomi<input required minLength={8} maxLength={200} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}/></label><label>Bajarilgan sana<input type="date" required max={today()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></label><label>Bajarilgan ish va natija<textarea required minLength={20} maxLength={2000} rows={4} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label><label>Dalil havolasi<input required type="url" placeholder="https://…" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })}/></label><footer><button className="btn btn-primary" disabled={busy}>Tekshiruvga yuborish</button></footer></form></div>}
    {grantOpen && actionTeacher && <div className="science-overlay" role="dialog" aria-modal="true"><form className="science-dialog science-action-dialog" onSubmit={grantBonus}><header><div><span className="science-label">O‘QITUVCHIGA USTAMA</span><h2>{actionTeacher.fullName}</h2></div><button type="button" onClick={() => setGrantOpen(false)} aria-label="Yopish"><X/></button></header><p>{month} oyi uchun ustama foizini hisobga qo‘shadigan ish qo‘shiladi. Buni bilvosita tasdiqlanishsiz to‘g‘ridan-to‘g‘ri qo‘shiladi.</p>{error && <p className="form-error">{error}</p>}    <label>Ustama yo‘nalishi<select value={grantForm.category} onChange={e => setGrantForm({ ...grantForm, category: e.target.value })}>{Object.entries(data.categories).map(([key, c]) => <option key={key} value={key}>{c.label} · +{c.percent}%</option>)}</select></label><label>Ish nomi<input required minLength={8} maxLength={200} placeholder="Masalan: Mahalla yoshlarida mentorlik" value={grantForm.title} onChange={e => setGrantForm({ ...grantForm, title: e.target.value })}/></label><label>Bajarilgan sana<input type="date" required min={`${month}-01`} max={`${month}-31`} value={grantForm.date} onChange={e => setGrantForm({ ...grantForm, date: e.target.value })}/></label><label>Bajarilgan ish va natijasi<textarea required minLength={20} maxLength={2000} rows={4} value={grantForm.description} onChange={e => setGrantForm({ ...grantForm, description: e.target.value })}/></label><label>Dalil havolasi<input required type="url" placeholder="https://…" value={grantForm.url} onChange={e => setGrantForm({ ...grantForm, url: e.target.value })}/></label><footer><button type="button" className="btn btn-outline" onClick={() => setGrantOpen(false)}>Bekor qilish</button><button className="btn btn-success" disabled={busy}><Plus size={16}/> Ustamani tasdiqlash</button></footer></form></div>}
    {penaltyOpen && actionTeacher && <div className="science-overlay" role="dialog" aria-modal="true"><form className="science-dialog science-action-dialog" onSubmit={addPenalty}><header><div><span className="science-label danger-label">MINUS USTAMA</span><h2>{actionTeacher.fullName}</h2></div><button type="button" onClick={() => setPenaltyOpen(false)} aria-label="Yopish"><X/></button></header><p>{month} oyi uchun o‘qituvchi oyligidan kamomad foizi ayriladi.</p>{error && <p className="form-error">{error}</p>}<label>Kamaytirish yo‘nalishi<select required value={penaltyForm.category} onChange={e => setPenaltyForm({ ...penaltyForm, category: e.target.value })}>{penaltyCategories.map(([key, label]) => <option key={key} value={key}>{label} · -5%</option>)}</select></label><label>Oy<input type="month" disabled value={month}/></label><label>Minus sababi va izoh<textarea required minLength={10} maxLength={1000} rows={5} placeholder="Masalan: dars mashg‘uloti hisobotini muddatida topshirmadi..." value={penaltyForm.reason} onChange={e => setPenaltyForm({ ...penaltyForm, reason: e.target.value })}/></label><footer><button type="button" className="btn btn-outline" onClick={() => setPenaltyOpen(false)}>Bekor qilish</button><button className="btn btn-danger-soft" disabled={busy}><TrendingDown size={16}/> -5% ni saqlash</button></footer></form></div>}
    {reviewing && <div className="science-overlay"><section className="science-dialog"><header><h2>Ishni tekshirish</h2><button onClick={() => setReviewing(null)}><X/></button></header><h3>{reviewing.title}</h3><p>{reviewing.description}</p><a href={reviewing.url} target="_blank" rel="noreferrer">Dalil havolasini ochish ↗</a><label>Tekshiruv izohi<textarea maxLength={1000} rows={4} value={note} onChange={e => setNote(e.target.value)}/></label>{error && <p className="form-error">{error}</p>}<footer><button className="btn btn-outline" disabled={busy || note.trim().length < 5} onClick={() => review('rejected')}>Rad etish</button><button className="btn btn-primary" disabled={busy} onClick={() => review('approved')}>Tasdiqlash</button></footer></section></div>}
    {pdf && <div className="science-overlay"><section className="science-dialog science-pdf"><header><h2>{pdf.name}</h2><button onClick={() => setPdf(null)}><X/></button></header><a href={pdf.url} download={pdf.name}><Download size={15}/> Yuklab olish</a><iframe title={pdf.name} src={pdf.url}/></section></div>}
  </div>
}
