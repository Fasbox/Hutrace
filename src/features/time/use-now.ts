import { useEffect, useState } from 'react'

/** Hora actual como estado: se actualiza cada segundo solo si `active`. Evita llamar a Date.now() durante el render. */
export function useNow(active: boolean, intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active, intervalMs])
  return now
}
