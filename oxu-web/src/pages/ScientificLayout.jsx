import { FlaskConical, FileText, Megaphone, Users } from 'lucide-react'
import MemberShell from '../components/MemberShell.jsx'
const links = [
  { to: '/scientific', end: true, icon: FlaskConical, label: 'Ilmiy bo‘lim va maoshlar' },
  { to: '/scientific/documents', icon: FileText, label: 'Ilmiy hujjatlar' },
  { to: '/scientific/open-lessons', icon: Megaphone, label: 'Ochiq dars va bayonnoma' },
  { to: '/scientific/profile', icon: Users, label: 'Mening profilim' },
]
export default function ScientificLayout() { return <MemberShell links={links} roleLabel="Ilmiy bo‘lim"/> }
