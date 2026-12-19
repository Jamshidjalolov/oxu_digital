import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, GraduationCap, LockKeyhole, Phone, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(phone.trim(), password)
      if (user.role === 'admin') navigate('/admin')
      else if (user.role === 'scientific') navigate('/scientific')
      else if (user.role === 'teacher') navigate('/teacher')
      else if (user.role === 'department_head') navigate('/department-head')
      else navigate('/student')
    } catch (err) {
      setError(err.response?.data?.message || 'Telefon yoki parol xato')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="workspace-login">
      <aside className="login-overview" aria-label="Osiyo Xalqaro Universiteti">
        <img className="login-campus-photo" src="/oxu-campus-1-optimized.jpg" alt="" />
        <div className="login-university-brand">
          <img className="login-university-logo" src="/oxu-logo.png" alt="Osiyo Xalqaro Universiteti logosi" />
          <h2>Osiyo Xalqaro<br />Universiteti</h2>
          <span className="login-brand-rule" aria-hidden="true" />
          <p>RAQAMLI TA’LIM PLATFORMASI</p>
        </div>
      </aside>

      <main className="login-workarea">
        <div className="login-mobile-brand">
          <img src="/oxu-logo.png" alt="Osiyo Xalqaro Universiteti logosi" />
        </div>
        <div className="login-sheet">
          <span className="login-lock"><ShieldCheck size={25} aria-hidden="true" /></span>
          <h1>Shaxsiy kabinetga kirish</h1>
          <p className="login-lead">Telefon raqamingiz va parolingizni kiriting.</p>

          {error && <div className="form-error" role="alert">{error}</div>}

          <form onSubmit={submit}>
            <div className="form-group">
              <label htmlFor="login-phone"><Phone size={17} aria-hidden="true" /> Telefon raqami</label>
              <div className="login-phone">
                <span aria-hidden="true">+998</span>
                <input id="login-phone" className="form-control" placeholder="901234567"
                  inputMode="tel" autoComplete="username" value={phone}
                  onChange={(event) => setPhone(event.target.value)} required />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="login-password"><LockKeyhole size={17} aria-hidden="true" /> Parol</label>
              <div className="login-password">
                <input id="login-password" className="form-control"
                  type={showPassword ? 'text' : 'password'} placeholder="••••••"
                  autoComplete="current-password" value={password}
                  onChange={(event) => setPassword(event.target.value)} required />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                  aria-pressed={showPassword}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Kirilmoqda...' : 'Tizimga kirish'} <ArrowRight size={17} />
            </button>
          </form>

          <p className="login-help"><GraduationCap size={24} aria-hidden="true" /><span>Kirish ma’lumotlarini universitetingiz administratoridan oling.</span></p>
        </div>
        <p className="login-copyright">© {new Date().getFullYear()} Osiyo Xalqaro Universiteti</p>
      </main>
    </div>
  )
}
