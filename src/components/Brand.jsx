import { Cross } from 'lucide-react'

export default function Brand({ compact = false, inverted = false }) {
  return (
    <span className={`brand ${inverted ? 'brand-inverted' : ''}`}>
      <span className="brand-mark"><Cross size={compact ? 16 : 18} strokeWidth={2} /></span>
      <span>Clinic<span>Desk</span></span>
    </span>
  )
}
