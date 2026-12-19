import { useEffect, useState } from 'react'
import { BookOpen, Download, FileText, UsersRound, X } from 'lucide-react'
import client from '../../api/client.js'
import './subject-details.css'

const hourLabel = { lecture: 'Ma’ruza', practice: 'Amaliyot', lab: 'Laboratoriya', experience: 'Tajriba', independent: 'Mustaqil ta’lim' }

export default function SubjectDetails({ subjectId, semester, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    client.get(`/department-subjects/${subjectId}`, { params: { semester }, signal: controller.signal })
      .then(response => setData(response.data))
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Fan ma’lumotlarini yuklab bo‘lmadi') })
    return () => controller.abort()
  }, [subjectId, semester])
  const hours = data?.hours || {}
  return <div className="dept-subject-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><section className="dept-subject-modal dept-subject-details" aria-label="Fan tafsilotlari"><header><div><span>FAN TAFSILOTLARI</span><h2>{data?.name || 'Yuklanmoqda…'}</h2><p>{data?.department || 'Kafedra biriktirilmagan'} · {data?.code || 'Kod yo‘q'}</p></div><button type="button" aria-label="Yopish" onClick={onClose}><X size={20}/></button></header>{error && <p className="form-error" role="alert">{error}</p>}{data && <div className="dept-subject-details-body"><div className="dept-subject-details-facts"><div><span>Kredit</span><b>{data.credits || 0}</b></div><div><span>Kurs / semestr</span><b>{data.course} / {data.semester}</b></div><div><span>Jadvaldagi darslar</span><b>{data.lessonCount}</b></div><div><span>Mas’ul</span><b>{data.responsible?.fullName || 'Biriktirilmagan'}</b></div></div><section><h3><UsersRound size={16}/> Biriktirilgan guruhlar</h3>{data.groups.length ? <div className="dept-subject-chips">{data.groups.map(group => <span key={group.id}>{group.name}</span>)}</div> : <p>Guruh biriktirilmagan.</p>}</section><section><h3><BookOpen size={16}/> O‘quv soatlari</h3><div className="dept-subject-hour-grid">{Object.entries(hours).map(([key, values]) => <div key={key}><span>{hourLabel[key] || key}</span><b>{(values?.[0] || 0) + (values?.[1] || 0)} soat</b></div>)}</div>{!Object.keys(hours).length && <p>Soatlar kiritilmagan.</p>}</section><section><h3><FileText size={16}/> Sillabus</h3>{data.syllabus ? <a className="btn btn-outline" href={data.syllabus.data} download={data.syllabus.name}><Download size={15}/> {data.syllabus.name} ni yuklab olish</a> : <p>Sillabus yuklanmagan.</p>}</section><section><h3><BookOpen size={16}/> Tasdiqlangan ochiq dars mavzulari</h3>{data.topics.length ? <ul className="dept-subject-topic-list">{data.topics.map((item, index) => <li key={index}><strong>{item.topic}</strong><small>{item.date} · {item.kind} {item.protocolApproved ? '· Bayonnoma tasdiqlangan' : ''}</small></li>)}</ul> : <p>Tanlangan semestrda tasdiqlangan mavzu yo‘q.</p>}</section></div>}</section></div>
}
