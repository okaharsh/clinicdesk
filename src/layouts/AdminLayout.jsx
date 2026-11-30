import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { CalendarDays, LayoutDashboard, LogOut, Stethoscope, Menu } from 'lucide-react'
import { useEffect, useState } from 'react'
import Brand from '../components/Brand'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export default function AdminLayout() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return }

    async function verifyDoctor() {
      const { data } = await supabase.auth.getSession()
      if (!data.session) {
        navigate('/admin-portal', { replace: true })
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.session.user.id)
        .maybeSingle()

      if (profile?.role !== 'doctor') {
        await supabase.auth.signOut()
        navigate('/admin-portal', { replace: true })
        return
      }
      setLoading(false)
    }

    verifyDoctor()
  }, [navigate])

  async function logout() {
    if (supabase) await supabase.auth.signOut()
    navigate('/admin-portal', { replace: true })
  }

  if (!isSupabaseConfigured) return <div className="setup-screen"><Brand /><h1>Configure Supabase</h1><p>Add the public project URL and anon key to continue.</p><code>.env.local</code></div>
  if (loading) return <div className="setup-screen"><div className="spinner" /></div>

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${open ? 'is-open' : ''}`}>
        <div className="admin-brand"><Brand /><button onClick={() => setOpen(false)}>×</button></div>
        <nav>
          <NavLink to="/admin-portal/dashboard" end onClick={() => setOpen(false)}><LayoutDashboard size={18}/>Overview</NavLink>
          <NavLink to="/admin-portal/dashboard/appointments" onClick={() => setOpen(false)}><CalendarDays size={18}/>Appointments</NavLink>
          <NavLink to="/admin-portal/dashboard/schedule" onClick={() => setOpen(false)}><Stethoscope size={18}/>Schedule</NavLink>
        </nav>
        <button className="sidebar-signout" onClick={logout}><LogOut size={17}/>Sign out</button>
      </aside>
      <button className="admin-mobile-menu" onClick={() => setOpen(true)}><Menu size={20}/> Menu</button>
      <main className="admin-main"><Outlet /></main>
    </div>
  )
}
