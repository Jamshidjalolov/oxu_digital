import { useId, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, ChevronRight, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { initials } from './PanelHeader.jsx'
export default function MemberShell({ links = [], sections, roleLabel }) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const menuId = useId()
  const toggle = useRef(null)
  const navigation = sections || [{ label: 'Ish maydoni', items: links }]
  const items = navigation.flatMap((section) => section.items)
  const home = items[0].to
  const profile = items.find((link) => link.to.endsWith('/profile'))
  const active = items.filter(({ to }) => pathname === to || (to !== home && pathname.startsWith(`${to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
  const date = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Tashkent', dateStyle: 'short' }).format(new Date())

  return (
    <div className={`member-shell workspace-shell${compact ? ' is-compact' : ''}`}>
      <a href="#workspace-content" className="workspace-skip">Asosiy qismga o‘tish</a>
      {menuOpen && <button type="button" className="workspace-menu-backdrop" aria-label="Menyuni yopish" onClick={() => setMenuOpen(false)} />}
      <aside className="member-sidebar" onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          toggle.current?.focus()
        }
      }}>
        <div className="member-sidebar-head">
          <NavLink to={home} className="member-brand" aria-label="OXU Digital bosh sahifasi" onClick={() => setMenuOpen(false)}>
            <span className="member-logo"><img src="/oxu-logo.png" alt="" /></span>
            <span><strong>OXU Digital</strong><small>Osiyo Xalqaro Universiteti</small></span>
          </NavLink>
          <button type="button" ref={toggle} className="member-menu-toggle" aria-controls={menuId} aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Menyuni yopish' : 'Menyuni ochish'} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <div className={`member-sidebar-body${menuOpen ? ' is-open' : ''}`} id={menuId}>
          <nav aria-label="Asosiy menyu">
            {navigation.map(({ label, items: sectionItems }) => {
              const entries = sectionItems.filter((link) => link !== profile)
              if (!entries.length) return null
              return (
                <div className="member-nav-section" key={label}>
                  <span className="member-nav-caption">{label}</span>
                  {entries.map(({ to, end, label: linkLabel, icon: Icon = LayoutDashboard }) => (
                    <NavLink key={to} to={to} end={end} title={linkLabel} aria-label={linkLabel} onClick={() => setMenuOpen(false)}>
                      <Icon size={18} aria-hidden="true" /><span>{linkLabel}</span>
                    </NavLink>
                  ))}
                </div>
              )
            })}
          </nav>
          <div className="member-sidebar-footer">
            <NavLink to={profile?.to || home} className="member-account" title="Mening profilim" aria-label="Mening profilim" onClick={() => setMenuOpen(false)}>
              <span className="member-avatar">{user?.avatar ? <img src={user.avatar} alt="" /> : initials(user?.fullName)}</span>
              <span className="member-account-text"><strong>{user?.fullName}</strong><small>{user?.group?.name || 'Mening profilim'}</small></span>
              <ChevronRight size={16} aria-hidden="true" />
            </NavLink>
            <button type="button" className="member-logout" onClick={logout} title="Chiqish" aria-label="Chiqish"><LogOut size={16} /> <span>Chiqish</span></button>
          </div>
        </div>
      </aside>
      <main className="member-main">
        <header className="member-top">
          <div className="workspace-location">
            <button type="button" className="workspace-rail-toggle" aria-label={compact ? 'Yon menyuni kengaytirish' : 'Yon menyuni ixchamlash'}
              aria-pressed={compact} onClick={() => setCompact(!compact)}>
              {compact ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
            <span>{roleLabel}</span>
            {active && <><ChevronRight size={14} aria-hidden="true" /><strong>{active.label}</strong></>}
          </div>
          <div className="member-top-actions">
            <span className="member-date"><CalendarDays size={15} aria-hidden="true" />{date}</span>
            <NavLink to={profile?.to || home} className="member-top-profile" aria-label="Mening profilim" title="Mening profilim">
              <span className="member-top-profile-avatar">{user?.avatar ? <img src={user.avatar} alt="" /> : initials(user?.fullName)}</span>
              <span className="member-top-profile-copy"><strong>{user?.fullName}</strong><small>{roleLabel}</small></span>
              <ChevronRight size={15} aria-hidden="true" />
            </NavLink>
          </div>
        </header>
        <div className="member-content" id="workspace-content" tabIndex={-1}><Outlet /></div>
      </main>
    </div>
  )
}
