import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, KeyRound, MailCheck } from 'lucide-react'
import Brand from '../components/Brand'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export function PatientLoginPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!isSupabaseConfigured) { setError('Supabase is not configured yet.'); return }
    setLoading(true)
    const { error: signInError } = await supabase.auth.signInWithPassword(form)
    setLoading(false)
    if (signInError) { setError(signInError.message); return }

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { setError('Authentication could not be completed.'); return }
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle()
    if (profile?.role === 'doctor') { navigate('/admin-portal/dashboard', { replace: true }); return }
    navigate('/patient/dashboard', { replace: true })
  }

  return <AuthShell eyebrow="Patient portal" title="Welcome back" subtitle="Sign in to manage appointments and care.">
    <form onSubmit={submit}>
      <div className="field"><label>Email address</label><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></div>
      <div className="field"><label>Password</label><input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required /></div>
      {error && <p className="field-error">{error}</p>}
      <button className="button button-primary auth-submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}<ArrowRight size={16}/></button>
    </form>
    <div className="auth-links"><Link to="/forgot-password">Forgot password?</Link><span>New patient? <Link to="/register">Create an account</Link></span></div>
  </AuthShell>
}

export function PatientRegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', password: '', confirmPassword: '' })
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!/^\+?[0-9]{10,14}$/.test(form.phone.replace(/\s/g, ''))) { setError('Enter a valid phone number.'); return }
    if (form.password.length < 8) { setError('Password must contain at least 8 characters.'); return }
    if (form.password !== form.confirmPassword) { setError('Passwords do not match.'); return }
    if (!isSupabaseConfigured) { setError('Supabase is not configured yet.'); return }

    setLoading(true)
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: { data: { full_name: form.fullName, phone: form.phone, role: 'patient' } }
    })
    setLoading(false)
    if (signUpError) { setError(signUpError.message); return }

    if (data.user) {
      await supabase.from('profiles').upsert({ id: data.user.id, full_name: form.fullName, phone: form.phone, role: 'patient' })
    }
    setSent(true)
  }

  if (sent) return <AuthShell eyebrow="Registration complete" title="Check your email" subtitle="Confirm your email address to activate your patient account."><div className="auth-success"><MailCheck size={34}/><p>We sent a secure confirmation link to <strong>{form.email}</strong>.</p><Link className="button button-primary" to="/login">Return to sign in</Link></div></AuthShell>

  return <AuthShell eyebrow="Patient portal" title="Create your account" subtitle="Manage visits and keep your care information together.">
    <form onSubmit={submit}>
      <div className="form-grid">
        <div className="field full"><label>Full name</label><input value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} required /></div>
        <div className="field"><label>Phone number</label><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required /></div>
        <div className="field"><label>Email address</label><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></div>
        <div className="field"><label>Password</label><input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required /></div>
        <div className="field"><label>Confirm password</label><input type="password" value={form.confirmPassword} onChange={e => setForm({ ...form, confirmPassword: e.target.value })} required /></div>
      </div>
      {error && <p className="field-error">{error}</p>}
      <button className="button button-primary auth-submit" disabled={loading}>{loading ? 'Creating account…' : 'Create account'}<ArrowRight size={16}/></button>
    </form>
    <div className="auth-links"><span>Already have an account? <Link to="/login">Sign in</Link></span></div>
  </AuthShell>
}

export function PatientForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!isSupabaseConfigured) { setError('Supabase is not configured yet.'); return }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` })
    if (resetError) { setError(resetError.message); return }
    setSent(true)
  }

  return <AuthShell eyebrow="Account recovery" title={sent ? 'Check your email' : 'Reset your password'} subtitle={sent ? 'Follow the secure link we sent you.' : 'Enter the email linked to your patient account.'}>
    {sent ? <div className="auth-success"><KeyRound size={34}/><p>If an account exists for <strong>{email}</strong>, a reset link has been sent.</p></div> : <form onSubmit={submit}><div className="field"><label>Email address</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>{error && <p className="field-error">{error}</p>}<button className="button button-primary auth-submit">Send reset link</button></form>}
    <div className="auth-links"><Link to="/login"><ArrowLeft size={14}/>Back to sign in</Link></div>
  </AuthShell>
}

function AuthShell({ eyebrow, title, subtitle, children }) {
  return <main className="auth-page"><Link to="/" className="auth-brand"><Brand /></Link><section className="auth-card"><div className="section-kicker">{eyebrow}</div><h1>{title}</h1><p className="auth-subtitle">{subtitle}</p>{children}</section></main>
}
