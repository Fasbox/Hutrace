import { useEffect, useState } from 'react'

export function useDebounced(input: string, delay = 250) {
  const [term, setTerm] = useState(input)
  useEffect(() => {
    const timer = setTimeout(() => setTerm(input), delay)
    return () => clearTimeout(timer)
  }, [delay, input])
  return term
}
