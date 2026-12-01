import { useEffect, useId, useRef, useState } from 'react'
import { ArrowRight, Building2, CalendarDays, Clock3, MapPin, Megaphone, Users, X } from 'lucide-react'
import { announcementDeadline, announcementKinds, formatAnnouncementTime, lessonLocation, lessonStart } from '../utils/openLessons.js'
import { formatDateUZ } from '../utils/week.js'

export default function OpenLessonStart({ lesson, department, onContinue, onClose }) {
  const dialog = useRef(null)
  const titleId = useId()
  const [kind, setKind] = useState('open')
  const now = Date.now()
  const deadline = announcementDeadline(lesson)
  const hours = Math.max(0, Math.floor((lessonStart(lesson) - now) / 3600000))
  const groups = (lesson.groups || []).map((group) => group.name).join(', ')

  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])

  return (
    <dialog ref={dialog} className="lesson-start-dialog" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="lesson-start-header">
        <h2 id={titleId}><Megaphone size={21} /> Dars e’lonini boshlash</h2>
        <button type="button" className="lesson-start-close" aria-label="Yopish" onClick={onClose}><X size={20} /></button>
      </header>
      <form className="lesson-start-body" onSubmit={(event) => {
        event.preventDefault()
        if (Date.now() <= deadline) onContinue(kind)
      }}>
        <div className="lesson-start-summary">
          <strong>{lesson.subject?.name || 'Fan'}</strong>
          <div className="lesson-start-meta">
            <span><CalendarDays size={14} /> {formatDateUZ(lesson.date)}, {lesson.startTime} · {lesson.pairNumber || '—'}-para</span>
            {Number.isFinite(hours) && <span><Clock3 size={14} /> Darsgacha {hours >= 24 ? `${Math.floor(hours / 24)} kun ` : ''}{hours % 24} soat</span>}
            {lesson.type && <span>{lesson.type}</span>}
            {groups && <span><Users size={14} /> {groups}</span>}
            {department && <span><Building2 size={14} /> {department}</span>}
            {lessonLocation(lesson) && <span><MapPin size={14} /> {lessonLocation(lesson)}</span>}
          </div>
        </div>
        <fieldset className="lesson-start-kinds">
          <legend>Dars turini tanlang</legend>
          <div className="lesson-start-choices">
            {Object.entries(announcementKinds).map(([value, details]) => (
              <label className="lesson-start-choice" key={value}>
                <span className="lesson-start-choice-title">
                  <strong>{details.label}</strong>
                  <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} />
                </span>
                <span>{details.description}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="lesson-start-deadline"><Clock3 size={15} /> E’lon yuborish muddati {formatAnnouncementTime(deadline)} gacha.</p>
        <div className="lesson-start-actions">
          <button className="btn btn-primary" disabled={!(now <= deadline)}>Davom etish <ArrowRight size={16} /></button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Bekor qilish</button>
        </div>
      </form>
    </dialog>
  )
}
