import { LayoutDashboard, Users, Layers, CalendarDays, BarChart3, Building2, FileText, Megaphone } from 'lucide-react'
import MemberShell from '../../components/MemberShell.jsx'

const sections = [
  {
    label: 'Umumiy',
    items: [{ to: '/admin', end: true, icon: LayoutDashboard, label: 'Bosh sahifa' }],
  },
  {
    label: 'O‘quv jarayoni',
    items: [
      { to: '/admin/schedule', icon: CalendarDays, label: 'Dars jadvali' },
      { to: '/admin/groups-subjects', icon: Layers, label: 'Guruhlar va fanlar' },
      { to: '/admin/open-lessons', icon: Megaphone, label: 'Ochiq dars e’lonlari' },
      { to: '/admin/report', icon: BarChart3, label: 'Hisobot' },
    ],
  },
  {
    label: 'Boshqaruv',
    items: [
      { to: '/admin/users', icon: Users, label: 'Foydalanuvchilar' },
      { to: '/admin/departments', icon: Building2, label: 'Kafedralar' },
      { to: '/admin/documents', icon: FileText, label: 'Ilmiy hujjatlar' },
      { to: '/admin/scientific', icon: BarChart3, label: 'Ilmiy bo‘lim va maoshlar' },
      { to: '/admin/profile', icon: Users, label: 'Mening profilim' },
    ],
  },
]

export default function AdminLayout() {
  return <MemberShell sections={sections} roleLabel="Administrator" />
}
