import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { CalendarDays, Menu, X } from 'lucide-react'
import { useState } from 'react'
import Brand from '../components/Brand'

export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const close = () => setOpen(false)

  return (
    <div className="public-shell">
      <header className="public-header">
        <div className="container nav-wrap">
          <NavLink to="/" aria-label="ClinicDesk home" onClick={close}><Brand /></NavLink>
          <nav className={`public-nav ${open ? 'is-open' : ''}`}>
            <NavLink to="/" onClick={close}>Home</NavLink>
            <a href="/#doctor" onClick={close}>About Doctor</a>
            <a href="/#services" onClick={close}>Services</a>
            <NavLink to="/track" onClick={close}>Track Appointment</NavLink>
            <a href="/#contact" onClick={close}>Contact</a>
            <NavLink to="/login" onClick={close}>Sign in</NavLink>
          </nav>
          <button className="button button-primary nav-book" onClick={() => navigate('/book')}>
            <CalendarDays size={17} /> Book appointment
          </button>
          <button className="nav-toggle" aria-label="Toggle navigation" onClick={() => setOpen(!open)}>
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="footer" id="contact">
        <div className="container footer-grid">
          <div><Brand inverted /><p>Thoughtful, considered care for every stage of your health journey.</p></div>
          <div><strong>Visit</strong><p>Clinic address placeholder<br />City, State — PIN</p></div>
          <div><strong>Contact</strong><p>+91 00000 00000<br />hello@clinicdesk.example</p></div>
          <div><strong>Hours</strong><p>Mon–Sat<br />9:00 AM — 6:00 PM</p></div>
        </div>
        <div className="container footer-bottom"><span>© {new Date().getFullYear()} ClinicDesk</span><span>Private & confidential</span></div>
      </footer>
    </div>
  )
}
