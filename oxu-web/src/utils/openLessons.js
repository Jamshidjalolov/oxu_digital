export const announcementKinds = {
  open: { label: 'Ochiq dars', description: 'Jadvaldagi mashg‘ulotni hamkasblar va rahbariyat kuzatuvi uchun ochiq o‘tkazing.' },
  travelling: { label: 'Sayyor dars', description: 'Mashg‘ulotni universitetdan tashqarida, masalan, korxona yoki muassasada o‘tkazing.' },
  binary: { label: 'Binar dars', description: 'Bir mashg‘ulotni ikki o‘qituvchi hamkorlikda olib boradi.' },
}

export const announcementStatuses = {
  pending: 'Tekshirilmoqda',
  approved: 'Tasdiqlangan',
  rejected: 'Rad etilgan',
}

export const protocolStatuses = {
  not_due: '—',
  pending: 'Kiritilmagan',
  draft: 'Qoralama',
  uploaded: 'Tekshirilmoqda',
  approved: 'Tasdiqlangan',
  rejected: 'Rad etilgan',
}

export const announcementDeadline = (lesson) => lessonStart(lesson) - 24 * 60 * 60 * 1000
export const lessonStart = (lesson) => Date.parse(`${lesson.date}T${lesson.startTime}:00+05:00`)

export function formatAnnouncementTime(timestamp) {
  if (!Number.isFinite(timestamp)) return '—'
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(timestamp)
}

export const lessonLocation = (lesson) => [lesson.room && `${lesson.room}-xona`, lesson.building].filter(Boolean).join(', ')
export const announcementCode = (id) => `#${String(id).slice(-7).toUpperCase()}`
export const protocolPdfLimit = 5 * 1024 * 1024

export function readProtocolPdf(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('PDF faylni o‘qib bo‘lmadi.'))
    reader.readAsDataURL(file)
  })
}
