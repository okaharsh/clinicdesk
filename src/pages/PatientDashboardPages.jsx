import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, UserRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { formatDate, formatTime } from '../utils/format'

export function PatientDashboardPage() {
  const [appointments, setAppointments] = useState([])
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      const { data: sessionData } = await supabase.auth.getSession()
      const user = sessionData.session?.user
      if (!user) { setLoading(false); return }
      const [profileResult, appointmentResult] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('appointments').select('*').eq('patient_id', user.id).order('appointment_date', { ascending: true }).order('appointment_time', { ascending: true })
      ])
      if (active) {
        setProfile(profileResult.data)
        setAppointments(appointmentResult.data || [])
        setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [])

  const today = new Date().toISOString().slice(0, 10)
  const upcoming = appointments.find(a => a.appointment_date >= today && !['cancelled', 'rejected', 'completed'].includes(a.status))
  const pending = appointments.filter(a => a.status === 'pending').length
  const completed = appointments.filter(a => a.status === 'completed').length

  return <>
    <header className="admin-header"><div><p>Patient overview</p><h1>Welcome{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</h1></div><Link className="button button-primary" to="/book">Book appointment</Link></header>
    {loading ? <div className="empty-state"><div className="spinner" style={{ margin: 'auto' }} /></div> : <>
      <div className="patient-stats">
        <PatientStat icon={CalendarDays} label="Next visit" value={upcoming ? formatDate(upcoming.appointment_date) : 'No visit scheduled'} />
        <PatientStat icon={Clock3} label="Pending" value={pending} />
        <PatientStat icon={CheckCircle2} label="Completed" value={completed} />
      </div>
      <section className="panel patient-next"><div className="panel-head"><h2>{upcoming ? 'Your next appointment' : 'Appointments'}</h2><Link className="text-link" to="/patient/appointments">View history <ArrowRight size={15}/></Link></div>{upcoming ? <AppointmentCard appointment={upcoming} /> : <div className="empty-state">You have no upcoming appointments.<br/><Link className="text-link" to="/book">Book an appointment</Link></div>}</section>
    </>}
  </>
}

export function PatientAppointmentsPage() {
  const [appointments, setAppointments] = useState([])
  const [category, setCategory] = useState('Upcoming')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      const { data: sessionData } = await supabase.auth.getSession()
      const user = sessionData.session?.user
      if (!user) { setLoading(false); return }
      const { data } = await supabase.from('appointments').select('*').eq('patient_id', user.id).order('appointment_date', { ascending: false }).order('appointment_time', { ascending: false })
      if (active) { setAppointments(data || []); setLoading(false) }
    }
    load()
    return () => { active = false }
  }, [])

  const today = new Date().toISOString().slice(0, 10)
  const filtered = appointments.filter(a => {
    if (category === 'Upcoming') return a.appointment_date >= today && ['pending', 'confirmed'].includes(a.status)
    if (category === 'Pending') return a.status === 'pending'
    if (category === 'Completed') return a.status === 'completed'
    return ['cancelled', 'rejected'].includes(a.status)
  })

  async function requestReschedule(appointment) {
    const date = window.prompt('Requested date (YYYY-MM-DD):')
    const time = window.prompt('Requested time (HH:MM):')
    if (!date || !time) return
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) { window.alert('Enter a valid date and time.'); return }
    const { error } = await supabase.from('reschedule_requests').insert({ appointment_id: appointment.id, requested_date: date, requested_time: time, status: 'pending' })
    window.alert(error ? error.message : 'Reschedule request submitted for doctor approval.')
  }

  async function requestCancellation(appointment) {
    if (!window.confirm('Request cancellation for this appointment?')) return
    const { error } = await supabase.rpc('request_appointment_cancellation', { p_appointment_id: appointment.id })
    window.alert(error ? error.message : 'Cancellation request recorded.')
  }

  return <><header className="admin-header"><div><p>Appointment history</p><h1>My Appointments</h1></div></header>
    <div className="filter-tabs patient-filter">{['Upcoming','Pending','Completed','Cancelled'].map(value => <button key={value} className={category === value ? 'active' : ''} onClick={() => setCategory(value)}>{value}</button>)}</div>
    {loading ? <div className="empty-state"><div className="spinner" style={{ margin: 'auto' }}/></div> : filtered.length ? <div className="patient-appointments">{filtered.map(appointment => <article className="patient-appointment" key={appointment.id}><AppointmentCard appointment={appointment}/>{appointment.status !== 'completed' && appointment.status !== 'cancelled' && <div className="appointment-actions"><button className="button button-secondary" onClick={() => requestReschedule(appointment)}>Request reschedule</button><button className="button button-secondary danger-text" onClick={() => requestCancellation(appointment)}>Request cancellation</button></div>}</article>)}</div> : <div className="panel empty-state">No {category.toLowerCase()} appointments.</div>}
  </>
}

export function PatientProfilePage() {
  const [profile, setProfile] = useState({ full_name: '', phone: '', role: 'patient' })
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => { async function load() { const { data: sessionData } = await supabase.auth.getSession(); const user = sessionData.session?.user; if (user) { const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(); if (data) setProfile(data) } setLoading(false) } load() }, [])

  async function save(event) {
    event.preventDefault()
    const { data: sessionData } = await supabase.auth.getSession()
    const user = sessionData.session?.user
    if (!user) return
    const { error } = await supabase.from('profiles').update({ full_name: profile.full_name, phone: profile.phone }).eq('id', user.id)
    if (!error) setSaved(true)
  }

  if (loading) return <div className="empty-state"><div className="spinner" style={{ margin: 'auto' }}/></div>
  return <><header className="admin-header"><div><p>Account settings</p><h1>Profile</h1></div></header><section className="panel profile-panel"><form onSubmit={save}><div className="form-grid"><div className="field"><label>Full name</label><input value={profile.full_name || ''} onChange={e => setProfile({ ...profile, full_name: e.target.value })}/></div><div className="field"><label>Phone number</label><input value={profile.phone || ''} onChange={e => setProfile({ ...profile, phone: e.target.value })}/></div></div><button className="button button-primary" style={{ marginTop: 20 }}>Save changes</button>{saved && <p style={{ color: 'var(--success)', marginBottom: 0 }}>Changes saved.</p>}</form></section></>
}

function PatientStat({ icon: Icon, label, value }) {
  return <div className="patient-stat"><div className="patient-stat-icon"><Icon size={18}/></div><small>{label}</small><strong>{value}</strong></div>
}

function AppointmentCard({ appointment }) {
  return <div className="patient-appointment-card"><div className="patient-appointment-date"><small>{formatDate(appointment.appointment_date).split(' ')[1] || 'Visit'}</small><strong>{formatDate(appointment.appointment_date).split(' ')[0]}</strong></div><div className="patient-appointment-info"><span className={`status-pill ${appointment.status}`}>{appointment.status}</span><h3>{formatTime(appointment.appointment_time)} · ClinicDesk</h3><p>{appointment.reason}</p>{appointment.booking_reference && <small>Reference {appointment.booking_reference}</small>}</div></div>
}
