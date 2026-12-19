import { BarChart3, Building2, CalendarDays, ClipboardList, FileText, Megaphone, Target, GraduationCap } from 'lucide-react'
import MemberShell from '../../components/MemberShell.jsx'

const links = [
  { to: '/teacher', label: 'Haftalik jadval', end: true, icon: CalendarDays },
  { to: '/teacher/open-lessons', label: 'Ochiq dars e’lonlari', icon: Megaphone, end: true },
  { to: '/teacher/open-lessons/protocols', label: 'Dars bayonnomalari', icon: ClipboardList },
  { to: '/teacher/stats', label: 'Mening statistikam', icon: BarChart3 },
  { to: '/teacher/monthly-work', label: 'Oylik ishlar va maosh', icon: BarChart3 },
  { to: '/teacher/pedagog-subjects', label: 'Pedagog fanlari', icon: FileText },
  { to: '/teacher/kpi', label: 'Ilmiy KPI — kabinetim', icon: Target },
  { to: '/teacher/department-kpi', label: 'Kafedra KPI', icon: Building2 },
  { to: '/teacher/documents', label: 'Hujjatlar', icon: FileText },
  { to: '/teacher/mentees', label: 'Mening shogirdlarim', icon: GraduationCap },
  { to: '/teacher/profile', label: 'Mening profilim' },
]

export default function TeacherLayout() {
  return <MemberShell links={links} roleLabel="O‘qituvchi" />
}
