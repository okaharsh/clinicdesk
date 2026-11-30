import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { formatDate, formatTime } from '../utils/format'

export default function AdminAppointmentsPage() {
  const [appointments, setAppointments] = useState([])
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('appointments')
      .select('*,patients(full_name,phone,age)')
      .order('appointment_date', { ascending: true })
      .order('appointment_time', { ascending: true })
    setAppointments(data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const today = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`

  const filtered = useMemo(() => {
    return appointments
      .filter((appointment) => {
        const term = search.toLowerCase()
        const matchesSearch = !term ||
          appointment.patients?.full_name?.toLowerCase().includes(term) ||
          appointment.patients?.phone?.includes(search)

        const status = filter.toLowerCase()
        let matchesFilter = true
        if (filter === 'Today') matchesFilter = appointment.appointment_date === today
        if (filter === 'Upcoming') matchesFilter = appointment.appointment_date >= today && appointment.status !== 'cancelled'
        if (['Pending', 'Completed', 'Cancelled'].includes(filter)) matchesFilter = appointment.status === status
        return matchesSearch && matchesFilter
      })
      .sort((a, b) => {
        const rank = { urgent: 0, high: 1, normal: 2 }
        const priorityDifference = rank[a.priority || 'normal'] - rank[b.priority || 'normal']
        if (priorityDifference !== 0) return priorityDifference
        return `${a.appointment_date}${a.appointment_time}`.localeCompare(`${b.appointment_date}${b.appointment_time}`)
      })
  }, [appointments, filter, search, today])

  async function update(id, changes) {
    const destructive = changes.status && ['cancelled', 'completed'].includes(changes.status)
    if (destructive && !window.confirm(`Change this appointment to ${changes.status}?`)) return
    await supabase.from('appointments').update(changes).eq('id', id)
    await load()
  }

  async function reschedule(id) {
    const date = window.prompt('New date (YYYY-MM-DD):')
    const time = window.prompt('New time (HH:MM):')
    if (!date || !time) return
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      window.alert('Enter valid date and time values.')
      return
    }
    await update(id, { appointment_date: date, appointment_time: time, status: 'pending' })
  }

  function handleAction(event, appointment) {
    const action = event.target.value
    if (action === 'confirm') update(appointment.id, { status: 'confirmed' })
    if (action === 'reject') update(appointment.id, { status: 'cancelled' })
    if (action === 'reschedule') reschedule(appointment.id)
    if (action === 'complete') update(appointment.id, { status: 'completed' })
    if (action === 'cancel') update(appointment.id, { status: 'cancelled' })
    event.target.value = ''
  }

  return (
    <>
      <header className="admin-header">
        <div><p>Patient management</p><h1>Appointments</h1></div>
      </header>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or phone" />
        </div>
        <div className="filter-tabs">
          {['All', 'Today', 'Upcoming', 'Pending', 'Completed', 'Cancelled'].map((value) => (
            <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{value}</button>
          ))}
        </div>
      </div>

      <section className="panel">
        <div className="table-wrap">
          {loading ? (
            <div className="empty-state"><div className="spinner" style={{ margin: 'auto' }} /></div>
          ) : filtered.length ? (
            <table className="admin-table">
              <thead>
                <tr><th>Patient</th><th>Date & time</th><th>Age</th><th>Contact</th><th>Reason</th><th>Status</th><th>Priority</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((appointment) => (
                  <tr key={appointment.id}>
                    <td><strong>{appointment.patients?.full_name}</strong></td>
                    <td>{formatDate(appointment.appointment_date)}<br /><small>{formatTime(appointment.appointment_time)}</small></td>
                    <td>{appointment.patients?.age || '—'}</td>
                    <td>{appointment.patients?.phone}</td>
                    <td>{appointment.reason}</td>
                    <td>{appointment.status}</td>
                    <td>
                      <div className="action-menu">
                        <select value={appointment.priority || 'normal'} onChange={(event) => update(appointment.id, { priority: event.target.value })}>
                          <option value="urgent">Urgent</option>
                          <option value="high">High</option>
                          <option value="normal">Normal</option>
                        </select>
                      </div>
                    </td>
                    <td>
                      <div className="action-menu">
                        <select defaultValue="" onChange={(event) => handleAction(event, appointment)}>
                          <option value="" disabled>Actions</option>
                          <option value="confirm">Confirm</option>
                          <option value="reject">Reject</option>
                          <option value="reschedule">Reschedule</option>
                          <option value="complete">Complete</option>
                          <option value="cancel">Cancel</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty-state">No appointments match this view.</div>
          )}
        </div>
      </section>
    </>
  )
}
