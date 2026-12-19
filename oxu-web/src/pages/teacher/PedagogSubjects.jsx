import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import client from '../../api/client.js'
import useRealtimeRevision from '../../useRealtimeRevision.js'
import { useConfirm } from '../../components/ConfirmProvider.jsx'
import '../department/subjects.css'
import './pedagog-subjects.css'

const kinds = { lecture: 'Ma’ruza', practice: 'Amaliyot', lab: 'Laboratoriya', seminar: 'Seminar' }
const now = new Date(), year = now.getFullYear(), month = now.getMonth()
const defaultTerm = `${month === 0 ? year - 1 : year}-${month >= 8 || month === 0 ? 'fall' : 'spring'}`
const dateLabel = date => new Intl.DateTimeFormat('uz-UZ', { timeZone: 'Asia/Tashkent', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(date))
const download = (data, name) => { const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) }

export default function PedagogSubjects({ basePath = '/teacher' }) {
  const { subjectId, topicId } = useParams()
  const location = useLocation(), navigate = useNavigate(), confirm = useConfirm()
  const revision = useRealtimeRevision()
  const semester = new URLSearchParams(location.search).get('semester') || defaultTerm
  const [rows, setRows] = useState([]), [subject, setSubject] = useState(null), [topics, setTopics] = useState([])
  const [query, setQuery] = useState(''), [kind, setKind] = useState(''), [pageSize, setPageSize] = useState(25), [page, setPage] = useState(1)
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false)
  const [newTopic, setNewTopic] = useState(''), [newKind, setNewKind] = useState('lecture')
  const [documentTitle, setDocumentTitle] = useState(''), [file, setFile] = useState(null), [refresh, setRefresh] = useState(0)
  const root = `${basePath}/pedagog-subjects`, suffix = `?semester=${semester}`
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(''); setFile(null); setDocumentTitle('')
    Promise.all([client.get(`/pedagog-subjects${suffix}`, { signal: controller.signal }), subjectId ? client.get(`/pedagog-subjects/${subjectId}${suffix}`, { signal: controller.signal }) : Promise.resolve(null)])
      .then(([list, detail]) => { setRows(list.data); setSubject(detail?.data.subject || null); setTopics(detail?.data.topics || []) })
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Ma’lumot yuklanmadi') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [subjectId, semester, revision, refresh])
  useEffect(() => { setPage(1) }, [subjectId, query, kind, pageSize, semester])
  const topic = topics.find(item => item.id === topicId)
  const filtered = (subjectId ? topics : rows).filter(item => (!subjectId || !kind || item.kind === kind) && `${item.name || item.title} ${item.department || ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize)), currentPage = Math.min(page, pages)
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  async function action(fn) { setError(''); setBusy(true); try { await fn() } catch (err) { setError(err.response?.data?.message || err.message || 'Amal bajarilmadi') } finally { setBusy(false) } }
  const openResource = item => action(async () => { const response = await client.get(`/pedagog-subjects/${subjectId}/topics/${item.id}/resource`, { responseType: 'blob' }); download(response.data, item.resource.name) })
  const deleteResource = item => action(async () => {
    if (!await confirm({ title: 'Resursni o‘chirish?', message: `${item.resource.name} faylini haqiqatan o‘chirmoqchimisiz?`, action: 'O‘chirish' })) return
    await client.delete(`/pedagog-subjects/${subjectId}/topics/${item.id}/resource`); setRefresh(value => value + 1)
  })
  const createTopic = event => { event.preventDefault(); action(async () => { await client.post(`/pedagog-subjects/${subjectId}/topics`, { title: newTopic.trim(), kind: newKind, semester }); setNewTopic(''); setRefresh(value => value + 1) }) }
  const upload = event => { event.preventDefault(); action(async () => {
    if (!file || !file.name.toLowerCase().endsWith('.pdf') || file.size > 5 * 1024 * 1024) throw new Error('5 MB gacha PDF fayl tanlang')
    const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = reject; reader.readAsDataURL(file) })
    await client.put(`/pedagog-subjects/${subjectId}/topics/${topicId}/resource`, { title: documentTitle.trim(), name: file.name, data }); navigate(`${root}/${subjectId}${suffix}`); setRefresh(value => value + 1)
  }) }
  const headers = subjectId ? ['N', 'Fan', 'Mavzu nomi', 'Resurs', 'Kiritilgan vaqt', 'Dars turi'] : ['N', 'ID', 'Fan nomi', 'Ruscha nomi', 'Inglizcha nomi', 'Kafedra nomi', 'Resurs soni', 'O‘quv reja soni', 'Fan dastur', 'Sillabus', 'Fan mavzulari', 'Mavzu resurslari']
  return <div className="dept-subjects-page pedagog-page"><section className="dept-subjects-panel">
    <header className="dept-subjects-bar"><h1>{topicId ? 'Yangi hujjat yaratish' : 'Men mas’ul bo‘lgan fanlar'}</h1></header>
    <div className="dept-subjects-content">
      {subjectId && <Link className="pedagog-back" to={topicId ? `${root}/${subjectId}${suffix}` : `${root}${suffix}`}>← {topicId ? 'Fan mavzulariga qaytish' : 'Fanlar ro‘yxatiga qaytish'}</Link>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <p role="status">Yuklanmoqda…</p> : topicId ? topic ? <form className="pedagog-document" onSubmit={upload}>
        <h2>Fan mavzusi matni</h2>
        <label>Hujjat nomi<input required minLength={3} maxLength={200} value={documentTitle} onChange={e => setDocumentTitle(e.target.value)} placeholder="Hujjat nomini kiriting"/></label>
        <label>Fan nomi<input readOnly value={subject?.name || ''}/></label>
        <label>Mashg‘ulot turi<input readOnly value={kinds[topic.kind]}/></label>
        <label>Mavzu<input readOnly value={topic.title}/></label>
        <label>Mavzu matni<div><input type="file" accept="application/pdf,.pdf" required onChange={e => setFile(e.target.files[0] || null)}/><small>PDF format, maksimal 5 MB.</small></div></label>
        <label>Mavzu kodi<input readOnly value={topic.id}/></label>
        <footer><button className="btn btn-primary" disabled={busy}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button></footer>
      </form> : <p>Mavzu topilmadi.</p> : <>
        <div className="dept-subjects-filters pedagog-filters">
          <label>Semestr<select value={semester} onChange={e => navigate(`${subjectId ? `${root}/${subjectId}` : root}?semester=${e.target.value}`)}>{[year - 2, year - 1, year, year + 1].flatMap(y => [<option key={`${y}-fall`} value={`${y}-fall`}>{y}–{y + 1} Kuzgi semestr</option>, <option key={`${y}-spring`} value={`${y}-spring`}>{y} Bahorgi semestr</option>])}</select></label>
          {subjectId && <><label>Fan<select value={subjectId} onChange={e => navigate(`${root}/${e.target.value}${suffix}`)}>{rows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label><label>Yo‘nalish<input readOnly value={subject?.direction || 'Biriktirilmagan'}/></label><label>Dars turi<select value={kind} onChange={e => setKind(e.target.value)}><option value="">Barchasi</option>{Object.entries(kinds).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label></>}
        </div>
        {subjectId && <form className="pedagog-new-topic" onSubmit={createTopic}><input aria-label="Yangi mavzu nomi" placeholder="Yangi mavzu nomi" required minLength={5} maxLength={300} value={newTopic} onChange={e => setNewTopic(e.target.value)}/><select aria-label="Yangi mavzu dars turi" value={newKind} onChange={e => setNewKind(e.target.value)}>{Object.entries(kinds).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select><button className="btn btn-primary" disabled={busy}>Mavzu qo‘shish</button></form>}
        <div className="dept-subjects-toolbar"><label>Sahifada <select value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>{[10, 25, 50, 100].map(size => <option key={size}>{size}</option>)}</select> ta yozuv</label><label>Qidirish: <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="qidiruv so‘zi"/></label></div>
        <div className="dept-subjects-table-wrap"><table className={`dept-subjects-table pedagog-table ${subjectId ? 'pedagog-topics' : ''}`}><thead><tr>{headers.map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{visible.map((item, index) => <tr key={item.id}><td>{(currentPage - 1) * pageSize + index + 1}</td>{subjectId ? <>
          <td>{subject?.name}</td><td>{item.title}</td><td>{item.resource ? <><button className="dept-table-link" disabled={busy} onClick={() => openResource(item)}>{item.resource.title}</button><button className="pedagog-delete" disabled={busy} onClick={() => deleteResource(item)}>O‘chirish</button></> : <Link to={`${root}/${subjectId}/topics/${item.id}/resource${suffix}`}>PDF yuklash</Link>}</td><td>{dateLabel(item.resource?.uploadedAt || item.createdAt)}</td><td>{kinds[item.kind]}</td>
        </> : <><td title={item.id}>{item.code || item.id.slice(-6)}</td><td><Link to={`${root}/${item.id}${suffix}`}>{item.name}</Link></td><td>{item.nameRu || '—'}</td><td>{item.nameEn || '—'}</td><td>{item.department || '—'}</td><td><Link to={`${root}/${item.id}${suffix}`}>{item.resourceCount}</Link></td><td>—</td><td>—</td><td><button className="dept-table-link" onClick={() => action(async () => { const response = await client.get(`/pedagog-subjects/${item.id}/syllabus`); const a = document.createElement('a'); a.href = response.data.data; a.download = response.data.name; a.click() })} disabled={!item.syllabusCount || busy}>{item.syllabusCount}</button></td><td><Link to={`${root}/${item.id}${suffix}`}>{item.topicCount}</Link></td><td><Link to={`${root}/${item.id}${suffix}`}>{item.resourceCount}</Link></td></>}</tr>)}{!visible.length && <tr><td colSpan={headers.length} className="dept-table-empty">{subjectId ? 'Hali mavzu kiritilmagan.' : 'Sizga mas’ul fan biriktirilmagan.'}</td></tr>}</tbody><tfoot><tr>{headers.map(label => <th key={label}>{label}</th>)}</tr></tfoot></table></div>
        <div className="dept-subjects-pagination"><span>Jami {filtered.length} ta yozuv</span><nav><button disabled={currentPage === 1} onClick={() => setPage(1)}>Birinchi</button><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Oldingi</button><span>{currentPage}</span><button disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Keyingi</button><button disabled={currentPage === pages} onClick={() => setPage(pages)}>Oxirgi</button></nav></div>
      </>}
    </div>
  </section></div>
}
