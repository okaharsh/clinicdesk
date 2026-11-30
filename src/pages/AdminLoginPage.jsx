import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Brand from '../components/Brand'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export default function AdminLoginPage(){
  const navigate=useNavigate();const [form,setForm]=useState({email:'',password:''});const [error,setError]=useState('');const [loading,setLoading]=useState(false)
  async function submit(e){e.preventDefault();setError('');if(!isSupabaseConfigured){setError('Add Supabase environment variables before signing in.');return}setLoading(true);const {error}=await supabase.auth.signInWithPassword(form);if(error){setLoading(false);setError(error.message);return}

    const {data:{session}}=await supabase.auth.getSession()
    if(!session){setLoading(false);setError('Authentication could not be completed.');return}

    const {data:profile}=await supabase.from('profiles').select('role').eq('id',session.user.id).maybeSingle()
    setLoading(false)
    if(profile?.role !== 'doctor'){await supabase.auth.signOut();setError('This account is not authorized for the doctor portal.');return}
    navigate('/admin-portal/dashboard',{replace:true})
  }
  return <main className="admin-login"><form className="login-card" onSubmit={submit}><Brand/><h1>Doctor administration</h1><p>Sign in to manage your practice.</p><div className="field"><label>Email address</label><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required/></div><div className="field"><label>Password</label><input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required/></div>{error&&<p className="field-error">{error}</p>}<button className="button button-primary" disabled={loading}>{loading?'Signing in…':'Sign in securely'}</button></form></main>
}
