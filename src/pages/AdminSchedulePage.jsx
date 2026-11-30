import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { formatTime, toDateInput } from '../utils/format'

export default function AdminSchedulePage(){
  const [week,setWeek]=useState(()=>startOfWeek(new Date()))
  const [appointments,setAppointments]=useState([])
  const [availability,setAvailability]=useState([])

  useEffect(()=>{load()},[week])

  async function load(){
    const start=toDateInput(week)
    const end=toDateInput(new Date(week.getFullYear(),week.getMonth(),week.getDate()+6))
    const [appointmentsResult,availabilityResult]=await Promise.all([
      supabase.from('appointments').select('*').gte('appointment_date',start).lte('appointment_date',end).neq('status','cancelled'),
      supabase.from('doctor_availability').select('*').order('day_of_week')
    ])
    setAppointments(appointmentsResult.data||[])
    setAvailability(availabilityResult.data||[])
  }

  const days=[0,1,2,3,4,5,6].map(i=>new Date(week.getFullYear(),week.getMonth(),week.getDate()+i))
  const hours=[9,10,11,12,14,15,16,17]

  async function blockDate(){
    const date=window.prompt('Date to block (YYYY-MM-DD):')
    if(!date)return
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){window.alert('Enter a valid date.');return}
    const {error}=await supabase.from('blocked_dates').insert({date,reason:'Doctor unavailable'})
    window.alert(error?error.message:'Date blocked successfully.')
  }

  async function configure(){
    const start=window.prompt('Working start time (HH:MM)', '09:00')
    const end=window.prompt('Working end time (HH:MM)', '17:30')
    if(!start||!end)return
    for(let day=1;day<=6;day++){
      await supabase.from('doctor_availability').upsert({day_of_week:day,start_time:start,end_time:end,slot_duration:30,is_available:true},{onConflict:'day_of_week'})
    }
    await load()
    window.alert('Working hours saved.')
  }

  return <>
    <header className="admin-header"><div><p>Working calendar</p><h1>Schedule</h1></div></header>
    <div className="schedule-toolbar">
      <div>
        <button className="button button-secondary" onClick={()=>setWeek(startOfWeek(new Date()))}>Today</button>
        <button className="button button-secondary" onClick={()=>setWeek(d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()-7))}><ChevronLeft size={16}/></button>
        <button className="button button-secondary" onClick={()=>setWeek(d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+7))}><ChevronRight size={16}/></button>
        <strong>{week.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</strong>
      </div>
      <div>
        <button className="button button-secondary" onClick={blockDate}>Block date</button>
        <button className="button button-primary" onClick={configure}><Plus size={16}/>Working hours</button>
      </div>
    </div>
    <div className="schedule-scroll"><div className="week-grid">
      <div className="week-header">Time</div>
      {days.map(d=><div className="week-header" key={d}><strong>{d.toLocaleDateString('en-IN',{weekday:'short'})}</strong><br/>{d.getDate()}</div>)}
      {hours.map(hour=>[<div className="time-label" key={`time-${hour}`}>{formatTime(`${String(hour).padStart(2,'0')}:00`)}</div>,...days.map(d=>{
        const date=toDateInput(d)
        const items=appointments.filter(a=>a.appointment_date===date&&Number(a.appointment_time.slice(0,2))===hour)
        return <div key={`${date}-${hour}`}>{items.map(a=><div className="appointment-chip" key={a.id}><strong>{formatTime(a.appointment_time)}</strong><br/>{a.patient_name||'Patient'}</div>)}</div>
      })])}
    </div></div>
    <p style={{color:'var(--muted)',fontSize:12,marginTop:12}}>{availability.length?`${availability.length} configured working days`:'Working hours have not been configured yet.'}</p>
  </>
}

function startOfWeek(date){const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());const offset=(d.getDay()+6)%7;return new Date(d.getFullYear(),d.getMonth(),d.getDate()-offset)}
