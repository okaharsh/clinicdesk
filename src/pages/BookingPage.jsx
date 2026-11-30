import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarCheck2, ChevronLeft, ChevronRight } from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { formatDate, formatTime, toDateInput } from '../utils/format'

const reasons = ['General consultation','Follow-up visit','Preventive health check','New symptom concern','Other']

function buildMonth(date){
  const first=new Date(date.getFullYear(),date.getMonth(),1)
  const start=(first.getDay()+6)%7
  const days=new Date(date.getFullYear(),date.getMonth()+1,0).getDate()
  return [...Array(start).fill(null),...Array.from({length:days},(_,i)=>i+1)]
}

export default function BookingPage(){
  const [step,setStep]=useState(1)
  const [errors,setErrors]=useState({})
  const [loading,setLoading]=useState(false)
  const [slotsLoading,setSlotsLoading]=useState(false)
  const [slots,setSlots]=useState([])
  const [noWorkingHours,setNoWorkingHours]=useState(false)
  const [reference,setReference]=useState('')
  const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1))
  const [form,setForm]=useState({fullName:'',phone:'',email:'',age:'',reason:'',notes:'',date:'',time:''})
  const monthDays=useMemo(()=>buildMonth(month),[month])

  useEffect(() => {
    let active = true
    async function loadSlots() {
      if (!form.date || !isSupabaseConfigured) {
        setSlots([])
        setNoWorkingHours(false)
        return
      }
      setSlotsLoading(true)
      setSlots([])
      setNoWorkingHours(false)

      const [availabilityResult, slotsResult] = await Promise.all([
        supabase.from('doctor_availability').select('id').eq('is_available', true),
        supabase.rpc('get_available_slots', { p_date: form.date })
      ])

      if (!active) return
      setSlotsLoading(false)

      if (slotsResult.error) {
        setErrors(e => ({ ...e, date: slotsResult.error.message }))
        return
      }

      setNoWorkingHours(!availabilityResult.error && (availabilityResult.data || []).length === 0)
      setSlots((slotsResult.data || []).map(row => String(row.slot_time || row).slice(0, 5)))
      setErrors(e => ({ ...e, date: '' }))
    }
    loadSlots()
    return () => { active = false }
  }, [form.date])

  function update(field,value){
    setForm(v => ({...v,[field]:value, ...(field === 'date' ? {time:''} : {})}))
    setErrors(e=>({...e,[field]:''}))
  }
  function validateDetails(){const e={};if(form.fullName.trim().length<2)e.fullName='Please enter the patient’s full name';if(!/^\+?[0-9]{10,14}$/.test(form.phone.replace(/\s/g,'')))e.phone='Enter a valid phone number';if(form.email&&!/^\S+@\S+\.\S+$/.test(form.email))e.email='Enter a valid email address';if(!form.age||Number(form.age)<1||Number(form.age)>120)e.age='Enter a valid age';setErrors(e);return !Object.keys(e).length}
  function validateConsultation(){const e={};if(!form.reason)e.reason='Select a reason for the appointment';setErrors(e);return !Object.keys(e).length}
  function validateDate(){const e={};if(!form.date)e.date='Choose an appointment date';if(!form.time)e.time='Choose an available time';setErrors(e);return !Object.keys(e).length}
  function next(){if(step===1&&!validateDetails())return;if(step===2&&!validateConsultation())return;if(step===3&&!validateDate())return;setStep(s=>s+1)}

  async function submit(){
    if(!isSupabaseConfigured){setErrors({submit:'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'});return false}
    setLoading(true);setErrors({})
    const {data,error}=await supabase.rpc('book_appointment',{
      p_full_name:form.fullName,p_phone:form.phone,p_email:form.email||null,p_age:Number(form.age),p_appointment_date:form.date,p_appointment_time:form.time,p_reason:form.reason,p_notes:form.notes||null
    })
    setLoading(false)
    if(error){setErrors({submit:error.message});return false}
    const booking = Array.isArray(data) ? data[0] : data
    setReference(booking?.booking_reference || booking?.reference || 'CONFIRMED')
    return true
  }

  async function confirmSubmit(){if(await submit())setStep(4)}

  const today=toDateInput(new Date())
  return <section className="booking-shell"><div className="container">
    <div className="booking-head"><div><div className="section-kicker">Appointment request</div><h1>Plan your visit.</h1></div>
      <div className="stepper">{['Patient','Consultation','Date & time','Confirmation'].map((label,i)=><button key={label} className={step===i+1?'active':step>i+1?'done':''} onClick={()=>step>i+1&&setStep(i+1)}>{i+1}. {label}</button>)}</div>
    </div>
    {step<4&&<div className="booking-grid">
      <div className="booking-card">
        {step===1&&<><h2>Patient details</h2><div className="form-grid">
          <Field label="Full name" className="full" error={errors.fullName}><input value={form.fullName} onChange={e=>update('fullName',e.target.value)} placeholder="As it appears on identification"/></Field>
          <Field label="Phone number" error={errors.phone}><input value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="10-digit mobile number"/></Field>
          <Field label="Age" error={errors.age}><input type="number" min="1" max="120" value={form.age} onChange={e=>update('age',e.target.value)} placeholder="Years"/></Field>
          <Field label="Email address (optional)" className="full" error={errors.email}><input type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com"/></Field>
        </div></>}
        {step===2&&<><h2>About the consultation</h2><div className="form-grid">
          <Field label="Reason for appointment" className="full" error={errors.reason}><select value={form.reason} onChange={e=>update('reason',e.target.value)}><option value="">Select a reason</option>{reasons.map(r=><option key={r}>{r}</option>)}</select></Field>
          <Field label="Additional notes (optional)" className="full"><textarea value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Share anything that may help prepare for the visit"/></Field>
        </div></>}
        {step===3&&<><h2>Choose date and time</h2><div className="calendar-layout"><div className="calendar">
          <div className="calendar-head"><strong>{month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</strong><div><button onClick={()=>setMonth(m=>new Date(m.getFullYear(),m.getMonth()-1,1))}><ChevronLeft size={17}/></button><button onClick={()=>setMonth(m=>new Date(m.getFullYear(),m.getMonth()+1,1))}><ChevronRight size={17}/></button></div></div>
          <div className="calendar-grid">{['M','T','W','T','F','S','S'].map((d,i)=><span key={i}>{d}</span>)}{monthDays.map((day,i)=>{if(!day)return <span key={i}/>;const value=toDateInput(new Date(month.getFullYear(),month.getMonth(),day));return <button key={i} disabled={value<today} className={form.date===value?'selected':''} onClick={()=>update('date',value)}>{day}</button>})}</div>
        </div><div><h3>Available times</h3>{errors.date&&<p className="field-error">{errors.date}</p>}<div className="slots-grid">{slotsLoading?<p>Loading availability…</p>:slots.length?slots.map(slot=><button key={slot} className={`slot ${form.time===slot?'selected':''}`} onClick={()=>update('time',slot)}>{formatTime(slot)}</button>):form.date&&!errors.date?noWorkingHours?<p className="field-error">Working hours have not been configured for ClinicDesk yet.</p>:<p className="field-error">No available times for this date. The clinic may be closed or fully booked.</p>:<p className="field-error">Select a date to view availability.</p>}</div>{errors.time&&<p className="field-error">{errors.time}</p>}</div></div></>}
        {errors.submit&&<p className="field-error">{errors.submit}</p>}
        <div className="form-actions">{step>1&&<button className="button button-secondary" onClick={()=>setStep(step-1)}><ArrowLeft size={16}/> Back</button>}<button className="button button-primary" onClick={step===3?confirmSubmit:next} disabled={loading || (step===3 && (!form.date || !form.time || slotsLoading || !slots.includes(form.time)))}>{loading?'Confirming…':step===3?'Confirm appointment':'Continue'}<ArrowRight size={16}/></button></div>
      </div>
      <aside className="summary-card"><h3>Booking summary</h3><Summary label="Patient" value={form.fullName||'Not provided'}/><Summary label="Reason" value={form.reason||'Not selected'}/><Summary label="Date" value={form.date?formatDate(form.date):'Not selected'}/><Summary label="Time" value={form.time?formatTime(form.time):'Not selected'}/></aside>
    </div>}
    {step===4&&<div className="booking-card confirmation"><div className="confirmation-icon"><CalendarCheck2/></div><h2>Appointment confirmed</h2><p>Your visit has been scheduled. Keep this reference for appointment tracking.</p><div className="reference">{reference}</div><div className="summary-card" style={{margin:'28px auto',maxWidth:420,textAlign:'left'}}><Summary label="Patient" value={form.fullName}/><Summary label="Date" value={formatDate(form.date)}/><Summary label="Time" value={formatTime(form.time)}/></div><button className="button button-primary" onClick={()=>window.print()}>Print confirmation</button></div>}
  </div></section>
}
function Field({label,error,className='',children}){return <div className={`field ${className}`}><label>{label}</label>{children}{error&&<div className="field-error">{error}</div>}</div>}
function Summary({label,value}){return <div className="summary-row"><span>{label}</span><strong>{value}</strong></div>}
