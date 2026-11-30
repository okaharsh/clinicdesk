import { ArrowRight, BadgeCheck, CalendarDays, Clock3, HeartPulse, MapPin, Stethoscope } from 'lucide-react'
import { Link } from 'react-router-dom'

const services = [
  { icon: Stethoscope, title: 'General consultation', text: 'Thoughtful assessment and a clear plan for everyday health concerns.' },
  { icon: HeartPulse, title: 'Preventive care', text: 'Proactive screenings and guidance designed around long-term wellbeing.' },
  { icon: BadgeCheck, title: 'Follow-up visits', text: 'Continuity of care with careful review of progress and next steps.' },
]

export default function LandingPage() {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span /> Private clinical care</div>
            <h1>Care that feels<br /><em>considered.</em></h1>
            <p>Personal, unhurried appointments with a clear focus on your health and peace of mind.</p>
            <div className="hero-actions">
              <Link className="button button-primary button-large" to="/book">Book an appointment <ArrowRight size={18}/></Link>
              <Link className="text-link" to="/track">Check an existing booking</Link>
            </div>
          </div>
          <div className="portrait-panel">
            <div className="portrait-arch"><div className="portrait-placeholder"><Stethoscope size={52}/><span>Doctor portrait</span></div></div>
            <div className="availability-card"><span className="status-dot"/><div><strong>Accepting appointments</strong><small>Next available · Today</small></div></div>
          </div>
        </div>
      </section>

      <section className="doctor-section" id="doctor">
        <div className="container doctor-grid">
          <div className="section-kicker">About the practice</div>
          <div className="doctor-copy"><h2>Care, with time for the whole person.</h2><p>Dr. [Name] provides attentive clinical care with an emphasis on listening carefully, explaining clearly, and creating practical plans tailored to each patient.</p><p className="placeholder-note">Professional credentials, specialization, and biography are editable placeholder content.</p></div>
          <div className="consultation-card">
            <div><small>First consultation</small><strong>30 minutes</strong></div>
            <div><small>Follow-up</small><strong>15–20 minutes</strong></div>
            <div><small>Languages</small><strong>English · Hindi</strong></div>
          </div>
        </div>
      </section>

      <section className="services-section" id="services">
        <div className="container">
          <div className="section-heading"><div><div className="section-kicker">Areas of care</div><h2>Focused, personal support.</h2></div><Link className="text-link" to="/book">View appointment options <ArrowRight size={16}/></Link></div>
          <div className="services-grid">{services.map(({icon: Icon, title, text}) => <article className="service-card" key={title}><Icon size={23}/><h3>{title}</h3><p>{text}</p><Link to="/book" aria-label={`Book ${title}`}><ArrowRight size={18}/></Link></article>)}</div>
        </div>
      </section>

      <section className="visit-section">
        <div className="container visit-grid">
          <div><div className="section-kicker">Plan your visit</div><h2>Everything you need to know.</h2></div>
          <div className="visit-list">
            <div><CalendarDays/><p><small>Appointments</small><strong>Monday — Saturday</strong></p></div>
            <div><Clock3/><p><small>Clinic hours</small><strong>9:00 AM — 6:00 PM</strong></p></div>
            <div><MapPin/><p><small>Location</small><strong>Clinic address placeholder</strong></p></div>
          </div>
        </div>
      </section>
    </>
  )
}
