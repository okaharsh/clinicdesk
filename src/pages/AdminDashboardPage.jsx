import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatTime } from '../utils/format'

export default function AdminDashboardPage(){
  const [appointments,setAppointments]=useState([])
  const [loading,setLoading]=useState(true)

  useEffect(()=>{
    let active=true
    async function load(){
      const {data}=await supabase
        .from('appointments')
        .select('*,patients(full_name,phone,age)')
        .order('appointment_date',{ascending:true})
        .order('appointment_time',{ascending:true})
        .limit(30)
      if(active){setAppointments(data||[]);setLoading(false)}
    }
    load()
    return()=>{active=false}
  },[])

  const today=toIso(new Date())
  const todayItems=appointments.filter(a=>a.appointment_date===today)
  const pending=appointments.filter(a=>a.status==='pending')
  const completed=appointments.filter(a=>a.status==='completed')
  const urgent=appointments.filter(a=>a.priority==='urgent'&&a.status!=='completed'&&a.status!=='cancelled')
  const hour=new Date().getHours()
  const greeting=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'

  return <>
    <header className="admin-header">
      <div><p>{greeting}, Doctor</p><h1>Practice overview</h1></div>
      <p>{new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date())}</p>
    </header>
    <div className="stats-grid">
      <Stat label="Today" value={todayItems.length}/><Stat label="Pending" value={pending.length}/><Stat label="Completed" value={completed.length}/><Stat label="Urgent" value={urgent.length}/>
    </div>
    <div className="dashboard-grid">
      <section className="panel">
        <div className="panel-head"><h2>Upcoming appointments</h2><Link className="text-link" to="/admin-portal/dashboard/appointments">View all</Link></div>
        {loading?<div className="empty-state"><div className="spinner" style={{margin:'auto'}}/></div>:appointments.length?
          <div className="table-wrap"><table className="admin-table"><thead><tr><th>Patient</th><th>Time</th><th>Reason</th><th>Priority</th></tr></thead><tbody>{appointments.slice(0,8).map(a=><tr key={a.id}><td><strong>{a.patients?.full_name||a.patient_name||'—'}</strong></td><td>{formatTime(a.appointment_time)}</td><td>{a.reason}</td><td><Priority value={a.priority}/></td></tr>)}</tbody></table></div>
          :<div className="empty-state">No appointments scheduled yet.</div>}
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Today’s schedule</h2><Link className="text-link" to="/admin-portal/dashboard/schedule">Open calendar</Link></div>
        {todayItems.length?todayItems.map(a=><div className="summary-row" key={a.id}><span>{formatTime(a.appointment_time)}</span><strong>{a.patients?.full_name||a.patient_name||'Patient'}</strong></div>):<div className="empty-state">No appointments today.</div>}
      </section>
    </div>
  </>
}

function Stat({label,value}){return <div className="stat-card"><small>{label}</small><strong>{value}</strong></div>}
function Priority({value='normal'}){return <span className={`priority-dot ${value}`}>{value}</span>}
function toIso(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
