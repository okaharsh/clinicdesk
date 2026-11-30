import { useState } from 'react'
import { Search } from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { formatDate, formatTime } from '../utils/format'

export default function TrackingPage(){
  const [form,setForm]=useState({reference:'',phone:''})
  const [result,setResult]=useState(null)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)

  async function submit(e){e.preventDefault();setError('');setResult(null)
    if(!form.reference.trim()||form.phone.replace(/\s/g,'').length<10){setError('Enter a valid reference and phone number.');return}
    if(!isSupabaseConfigured){setError('Supabase is not configured yet.');return}
    setLoading(true)
    const {data,error:lookupError}=await supabase.rpc('lookup_appointment',{p_reference:form.reference.trim(),p_phone:form.phone.replace(/\s/g,'')})
    setLoading(false)
    if(lookupError){setError(lookupError.message);return}
    if(!data||data.length===0){setError('No matching appointment was found. Check both details and try again.');return}
    setResult(Array.isArray(data)?data[0]:data)
  }

  return <section className="tracking-shell"><div className="container"><div><div className="section-kicker">Appointment tracker</div><h1>Check your booking.</h1></div>
    <div className="booking-card tracking-card"><form onSubmit={submit}><div className="field"><label>Appointment reference</label><input value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})} placeholder="CD-XXXXXX"/></div><div className="field"><label>Registered phone number</label><input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="10-digit mobile number"/></div><button className="button button-primary" style={{height:43,alignSelf:'end'}} disabled={loading}>{loading?'Checking…':<><Search size={16}/>Check status</>}</button></form>{error&&<p className="field-error" style={{marginTop:16}}>{error}</p>}
      {result&&<div className="tracking-result"><span className="result-status">{result.status}</span><h3>{result.full_name}</h3><p>{formatDate(result.appointment_date)} · {formatTime(result.appointment_time)}</p><p style={{color:'var(--muted)',fontSize:13}}>{result.reason}</p></div>}
    </div>
  </div></section>
}
