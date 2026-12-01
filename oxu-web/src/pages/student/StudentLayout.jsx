import { CalendarDays, ClipboardCheck } from 'lucide-react'
import MemberShell from '../../components/MemberShell.jsx'

const links = [
  { to: '/student', label: 'Haftalik jadval', end: true, icon: CalendarDays },
  { to: '/student/attendance', label: 'Mening davomatim', icon: ClipboardCheck },
  { to: '/student/profile', label: 'Mening profilim' },
]

export default function StudentLayout() {
  return <MemberShell links={links} roleLabel="Talaba" />
}
