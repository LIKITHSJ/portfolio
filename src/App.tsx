import { useEffect, useState } from 'react'
import Dashboard from './components/Dashboard'
import ProPage from './components/ProPage'

const isTerminal = () => window.location.hash === '#terminal'

export default function App() {
  const [terminal, setTerminal] = useState(isTerminal)

  useEffect(() => {
    const on = () => {
      setTerminal(isTerminal())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  return terminal ? <Dashboard /> : <ProPage />
}