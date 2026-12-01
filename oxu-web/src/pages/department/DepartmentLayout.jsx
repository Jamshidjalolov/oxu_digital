import { Building2, CalendarDays, ClipboardList, Megaphone, BarChart3 } from 'lucide-react'
import MemberShell from '../../components/MemberShell.jsx'

const links = [
  { to: '/department-head', label: 'Kafedra KPI', end: true, icon: Building2 },
  { to: '/department-head/schedule', label: 'Mening dars jadvalim', icon: CalendarDays },
  { to: '/department-head/open-lessons', label: 'Ochiq dars e’lonlari', icon: Megaphone, end: true },
  { to: '/department-head/open-lessons/protocols', label: 'Dars bayonnomalari', icon: ClipboardList },
  { to: '/department-head/workload', label: 'Mening yuklamam', icon: BarChart3 },
  { to: '/department-head/profile', label: 'Mening profilim' },
]

export default function DepartmentLayout() {
  return <MemberShell links={links} roleLabel="Kafedra mudiri" />
}
