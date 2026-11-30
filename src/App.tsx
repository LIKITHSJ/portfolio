import { Suspense, lazy, useEffect, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import ProPage from './components/ProPage'

// dashboard code only downloads when someone opens terminal mode
const Dashboard = lazy(() => import('./components/Dashboard'))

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

  return (
    <>
      {terminal ? (
        <Suspense fallback={<div className="p-6 text-sm text-accent">booting terminal mode…</div>}>
          <Dashboard />
        </Suspense>
      ) : (
        <ProPage />
      )}
      <Analytics />
    </>
  )
}