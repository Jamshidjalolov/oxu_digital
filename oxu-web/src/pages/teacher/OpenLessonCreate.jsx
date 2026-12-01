import { cloneElement, useEffect, useId, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronDown, ChevronLeft, ClipboardList, LockKeyhole, Send } from 'lucide-react'
import client from '../../api/client.js'
import { announcementKinds } from '../../utils/openLessons.js'
import { formatDateUZ } from '../../utils/week.js'

function FormRow({ label, readOnly = false, hint, wide = false, children }) {
  const id = useId()
  return (
    <div className={`announcement-form-row${wide ? ' is-wide' : ''}`}>
      <label htmlFor={id}>{label}{readOnly && <LockKeyhole size={13} aria-hidden="true" />}</label>
      <div>{cloneElement(children, { id, 'aria-describedby': hint ? `${id}-hint` : undefined })}{hint && <small id={`${id}-hint`}>{hint}</small>}</div>
    </div>
  )
}

function AnnouncementForm({ context, kind, scheduleLink, onSaved }) {
  const { lesson, department, groups, canSubmit, blockedReason } = context
  const type = announcementKinds[kind].label
  const [title, setTitle] = useState(() => `${lesson.subject?.name || 'Fan'} · ${type}`.slice(0, 200))
  const [topic, setTopic] = useState('')
  const [groupId, setGroupId] = useState('all')
  const [location, setLocation] = useState(context.location)
  const [onCampus, setOnCampus] = useState(kind !== 'travelling' && !/masofaviy|onlayn|online/i.test(context.location))
  const [notes, setNotes] = useState('')
  const [showSchedule, setShowSchedule] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const scheduleFieldsId = useId()
  const editableLocation = kind === 'travelling' || !context.location
  const groupsFor = (value) => value === 'all' ? groups : groups.filter((group) => group.id === value)
  const studentCount = groupsFor(groupId).reduce((sum, group) => sum + group.studentCount, 0)

  async function submit(event) {
    event.preventDefault()
    if (!canSubmit || saving) return
    if (title.trim().length < 8 || topic.trim().length < 8 || !location.trim()) {
      setError('Hujjat nomi va mavzu kamida 8 belgidan iborat bo‘lsin. Manzilni ham kiriting.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await client.post('/open-lessons', {
        lessonId: lesson._id, kind, title, topic, location, onCampus, notes,
        groupIds: groupsFor(groupId).map((group) => group.id),
      })
      onSaved()
    } catch (err) {
      setError(err.response?.data?.message || 'E’lonni saqlab bo‘lmadi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="announcement-sheet" onSubmit={submit}>
      <header className="announcement-sheet-head">
        <ClipboardList size={23} />
        <div><h1>{type} e’loni</h1><p>{lesson.subject?.name || 'Fan'} · {formatDateUZ(lesson.date)} · {lesson.pairNumber || '—'}-para</p></div>
      </header>
      {!canSubmit && <p className="form-error" role="alert">{blockedReason}</p>}
      <div className="announcement-form-layout">
        <section className="announcement-fields">
          <h2><ClipboardList size={17} /> E’lon tafsilotlari</h2>
          <FormRow label="Hujjat nomi" wide><input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={8} maxLength={200} /></FormRow>
          <FormRow label="Dars mavzusi" wide><input className="form-control" value={topic} onChange={(e) => setTopic(e.target.value)} required minLength={8} maxLength={300} /></FormRow>
          <FormRow label="Guruh" readOnly={groups.length < 2}>
            {groups.length > 1 ? (
              <select className="form-control" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                <option value="all">Barcha guruhlar</option>
                {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
              </select>
            ) : <input className="form-control" readOnly value={groups[0]?.name || 'Guruh biriktirilmagan'} />}
          </FormRow>
          <FormRow label="Talabalar soni" readOnly hint="Davomat ro‘yxatidan avtomatik olindi.">
            <input className="form-control" type="number" value={studentCount} readOnly />
          </FormRow>
          <FormRow label="Dars universitet hududidami?" wide>
            <select className="form-control" value={String(onCampus)} onChange={(e) => setOnCampus(e.target.value === 'true')}>
              <option value="true">Ha</option><option value="false">Yo‘q</option>
            </select>
          </FormRow>
          {editableLocation && <FormRow label="Dars manzili" wide>
            <input className="form-control" required maxLength={250} value={location} onChange={(e) => setLocation(e.target.value)} />
          </FormRow>}
          <FormRow label="Qo‘shimcha ma’lumotlar" wide>
            <textarea className="form-control" rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormRow>
        </section>
        <button type="button" className="announcement-schedule-toggle" aria-expanded={showSchedule} aria-controls={scheduleFieldsId}
          onClick={() => setShowSchedule(!showSchedule)}><CalendarDays size={16} /> Jadval ma’lumotlari <ChevronDown size={16} /></button>
        <section className={`announcement-fields announcement-schedule-fields${showSchedule ? ' is-open' : ''}`} id={scheduleFieldsId}>
          <h2><CalendarDays size={17} /> Dars jadvalidan</h2>
          <FormRow label="Fan nomi" readOnly wide><input className="form-control" readOnly value={lesson.subject?.name || '—'} /></FormRow>
          <FormRow label="Kafedra" readOnly wide><input className="form-control" readOnly value={department || 'Kafedra biriktirilmagan'} /></FormRow>
          <FormRow label="Mashg‘ulot turi" readOnly><input className="form-control" readOnly value={lesson.type || '—'} /></FormRow>
          <FormRow label="Para" readOnly><input className="form-control" readOnly value={lesson.pairNumber ?? '—'} /></FormRow>
          <FormRow label="O‘tkaziladigan kun" readOnly wide><input className="form-control" readOnly value={`${formatDateUZ(lesson.date)} · ${lesson.startTime}–${lesson.endTime}`} /></FormRow>
          {!editableLocation && <FormRow label="Dars manzili" readOnly wide>
            <input className="form-control" readOnly value={location} />
          </FormRow>}
        </section>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="announcement-sheet-actions">
        <button className="btn btn-primary" disabled={!canSubmit || saving || !groups.length}><Send size={16} /> {saving ? 'Saqlanmoqda…' : 'Saqlash'}</button>
        <Link className="btn btn-outline" to={scheduleLink}>Bekor qilish</Link>
      </div>
    </form>
  )
}

export default function OpenLessonCreate({ basePath = '/teacher', schedulePath = '/teacher' }) {
  const { lessonId } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const kind = params.get('kind') || 'open'
  const week = params.get('week')
  const scheduleLink = week ? `${schedulePath}?week=${encodeURIComponent(week)}` : schedulePath
  const [result, setResult] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    client.get(`/open-lessons/lesson/${lessonId}`, { signal: controller.signal })
      .then(({ data }) => setResult({ lessonId, data }))
      .catch((err) => {
        if (!controller.signal.aborted) setResult({ lessonId, error: err.response?.data?.message || 'Darsni yuklab bo‘lmadi.' })
      })
    return () => controller.abort()
  }, [lessonId])

  const current = result?.lessonId === lessonId ? result : null
  return (
    <div className="open-page announcement-create">
      <Link className="announcement-back" to={scheduleLink}><ChevronLeft size={18} /> Dars jadvaliga qaytish</Link>
      {!Object.hasOwn(announcementKinds, kind) ? <p className="form-error" role="alert">Dars turi noto‘g‘ri tanlangan.</p>
        : !current ? <p role="status">Dars ma’lumotlari yuklanmoqda…</p>
          : current.error ? <p className="form-error" role="alert">{current.error}</p>
            : <AnnouncementForm key={`${lessonId}:${kind}`} context={current.data} kind={kind} scheduleLink={scheduleLink}
              onSaved={() => navigate(`${basePath}/open-lessons`, { replace: true, state: { saved: true } })} />}
    </div>
  )
}
