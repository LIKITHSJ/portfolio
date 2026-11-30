import { useEffect, useRef, useState } from 'react'

type Props = {
  text: string
  speed?: number // ms per character
  delay?: number // ms before typing starts (after it becomes visible)
  keepCursor?: boolean // keep blinking cursor after finishing
  className?: string
}

export default function Typewriter({ text, speed = 40, delay = 0, keepCursor = false, className = '' }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const [n, setN] = useState(0)
  const [started, setStarted] = useState(false)

  // start once it scrolls into view
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = window.setTimeout(() => {
        setStarted(true)
        setN(text.length)
      }, 0)
      return () => window.clearTimeout(id)
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true)
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [text])

  // type one character at a time
  useEffect(() => {
    if (!started || n >= text.length) return
    const id = window.setTimeout(() => setN((x) => x + 1), n === 0 ? delay : speed)
    return () => window.clearTimeout(id)
  }, [started, n, text, speed, delay])

  const typing = started && n < text.length
  const showCursor = typing || (keepCursor && n >= text.length)

  return (
    <span ref={ref} className={`relative inline-grid ${className}`} aria-label={text} role="text">
      {/* invisible full text reserves the space, so the layout never jumps */}
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">
        {text}
      </span>
      <span className="col-start-1 row-start-1" aria-hidden="true">
        {text.slice(0, n)}
        {showCursor && (
          <span className={`ml-0.5 text-accent ${typing ? '' : 'animate-pulse'}`}>▍</span>
        )}
      </span>
    </span>
  )
}