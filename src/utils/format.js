export function formatDate(date, options = {}) {
  if (!date) return '—'
  const value = typeof date === 'string' && !date.includes('T') ? new Date(`${date}T12:00:00`) : new Date(date)
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...options }).format(value)
}

export function formatTime(time) {
  if (!time) return '—'
  const [hour, minute] = time.slice(0, 5).split(':').map(Number)
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date(2026, 0, 1, hour, minute))
}

export function toDateInput(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
