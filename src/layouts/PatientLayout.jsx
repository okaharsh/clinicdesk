import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { CalendarDays, LayoutDashboard, LogOut, Menu, UserRound } from 'lucide-react'
import Brand from '../components/Brand'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export default function PatientLayout() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return }

    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        navigate('/login', { replace: true })
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.session.user.id)
        .maybeSingle()

      if (profile?.role === 'doctor') {
        navigate('/admin-portal/dashboard', { replace: true })
        return
      }
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') navigate('/login', { replace: true })
    })

    return () => listener.subscription.unsubscribe()
  }, [navigate])

  async function logout() {
    await supabase.auth.signOut()
  }

  if (!isSupabaseConfigured) {
    return <div className="setup-screen"><Brand /><h1>Patient portal setup</h1><p>Configure Supabase before using patient authentication.</p><code>.env.local</code></div>
  }
  if (loading) return <div className="setup-screen"><div className="spinner" /></div>

  return (
    <div className="patient-shell">
      <aside className={`patient-sidebar ${open ? 'is-open' : ''}`}>
        <div className="patient-brand"><Brand /><button onClick={() => setOpen(false)}>×</button></div>
        <nav>
          <NavLink to="/patient/dashboard" end onClick={() => setOpen(false)}><LayoutDashboard size={18}/>Overview</NavLink>
          <NavLink to="/patient/appointments" onClick={() => setOpen(false)}><CalendarDays size={18}/>My Appointments</NavLink>
          <NavLink to="/book" onClick={() => setOpen(false)}><CalendarDays size={18}/>Book Appointment</NavLink>
          <NavLink to="/patient/profile" onClick={() => setOpen(false)}><UserRound size={18}/>Profile</NavLink>
        </nav>
        <button className="sidebar-signout" onClick={logout}><LogOut size={17}/>Logout</button>
      </aside>
      <button className="admin-mobile-menu" onClick={() => setOpen(true)}><Menu size={20}/> Menu</button>
      <main className="patient-main"><Outlet /></main>
    </div>
  )
}
