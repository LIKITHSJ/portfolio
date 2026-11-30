import { useEffect, useState } from 'react'
import ContribTree from './ContribTree'
import SceneCanvas from './SceneCanvas'
import { ideas } from '../data/ideas'
import { links, projects } from '../data/profile'
import { useGithub } from '../lib/github'
import { applyTheme, currentTheme, themes } from '../lib/themes'
import Typewriter from './Typewriter'

const EMAIL = 'likhi.javarappa@gmail.com'
const GITHUB = links.find((l) => l.name === 'github')?.url ?? 'https://github.com/LIKITHSJ'
const LINKEDIN = links.find((l) => l.name === 'linkedin')?.url ?? 'https://www.linkedin.com/in/likhith-s-j'
const DOI = 'https://doi.org/10.1109/ICISC65841.2025.11188994'

const NAV: [string, string][] = [
  ['projects', 'projects'],
  ['research', 'research'],
  ['skills', 'skills'],
  ['contact', 'contact'],
]

const EXTRA_LINKS: Record<string, [string, string][]> = {
  'iot-fort': [['IEEE paper', DOI]],
}

const SKILLS: [string, string[]][] = [
  ['security & networking', ['Zero Trust architecture', 'AES-GCM', 'MQTT', 'LoRa', 'AODV routing', 'Linux']],
  ['machine learning', ['XGBoost', 'scikit-learn', 'pandas', 'SHAP / LIME', 'adversarial ML']],
  ['programming', ['Python', 'C / C++', 'TypeScript', 'Java', 'Bash']],
  ['embedded & iot', ['ESP32', 'Arduino', 'GPS modules']],
  ['web & tools', ['React', 'Node.js', 'Git', 'AWS', 'Vercel', 'MySQL', 'MongoDB']],
]

const RESULTS: [string, string, string][] = [
  ['CIC-IDS2017 (improved)', '0.9988', '0.15%'],
  ['UNSW-NB15', '0.9661', '5.46%'],
  ['CSE-CIC-IDS2018 (improved)', '1.0000', '0.04%'],
]

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

function SectionTitle({ n, title }: { n: string; title: string }) {
  return (
    <div className="mb-10">
      <p className="text-xs text-accent">// {n}</p>
      <h2 className="mt-2 text-3xl font-bold text-fg">
        <Typewriter text={title} speed={45} />
      </h2>
    </div>
  )
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="border border-line px-2 py-0.5 text-xs text-dim">{children}</span>
}

export default function ProPage() {
  const github = useGithub()
  const [theme, setTheme] = useState(currentTheme)

  useEffect(() => {
    const on = () => setTheme(currentTheme())
    window.addEventListener('themechange', on)
    return () => window.removeEventListener('themechange', on)
  }, [])

  return (
    <div className="min-h-full">
      {/* nav */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3 text-sm">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="font-bold text-fg">
            likhith<span className="text-accent">.sj</span>
          </button>
          <nav className="hidden gap-5 text-dim md:flex">
            {NAV.map(([label, id]) => (
              <button key={id} onClick={() => go(id)} className="hover:text-accent">
                {label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center gap-1.5 sm:flex" aria-label="colour theme">
              {Object.entries(themes).map(([name, t]) => (
                <button
                  key={name}
                  title={name}
                  aria-label={`theme ${name}`}
                  onClick={() => applyTheme(name)}
                  className={`h-3 w-3 rounded-full border ${theme === name ? 'border-fg' : 'border-line'}`}
                  style={{ background: t.accent }}
                />
              ))}
            </div>
            <a href="#terminal" className="border border-accent px-3 py-1 text-xs text-accent hover:bg-accent hover:text-bg">
              &gt;_ terminal mode
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* hero */}
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 pt-16 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pt-24">
          <div>
            <p className="text-xs text-accent">// hello, I'm</p>
            <h1 className="mt-3 text-5xl font-bold tracking-tight text-fg sm:text-6xl">
              <Typewriter text="Likhith S J" speed={90} delay={300} />
            </h1>
            <p className="mt-5 text-lg text-fg">
              <Typewriter
                text="Computer science engineer building secure networks and trustworthy ML."
                speed={28}
                delay={1450}
                keepCursor
              />
            </p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-dim">
              B.Tech in Computer Science and Engineering from Dayananda Sagar University (CGPA 7.91, First Class with
              Distinction). I work on network and IoT security, and on intrusion detection that stays reliable under
              adversarial attacks.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Chip>IEEE ICISC 2025</Chip>
              <Chip>Indian patent application</Chip>
              <Chip>3 open-source security projects</Chip>
            </div>
            <div className="mt-8 flex flex-wrap gap-3 text-sm">
              <button onClick={() => go('projects')} className="bg-accent px-4 py-2 font-bold text-bg hover:opacity-90">
                view projects
              </button>
              <a href={GITHUB} target="_blank" rel="noreferrer" className="border border-line px-4 py-2 text-fg hover:border-accent">
                github ↗
              </a>
              <a href={LINKEDIN} target="_blank" rel="noreferrer" className="border border-line px-4 py-2 text-fg hover:border-accent">
                linkedin ↗
              </a>
            </div>
          </div>

          <div className="border border-line">
            <div className="flex items-center justify-between border-b border-line px-3 py-1 text-xs text-dim">
              <span>[ live github activity ]</span>
              <span className="text-accent">●</span>
            </div>
            <div className="h-72 p-3">
              <ContribTree github={github} />
            </div>
            <div className="grid grid-cols-3 border-t border-line text-center text-xs">
              {[
                ['repos', github?.repos],
                ['stars', github?.stars],
                ['commits / yr', github?.contributions],
              ].map(([k, v]) => (
                <div key={k as string} className="border-r border-line py-3 last:border-r-0">
                  <div className="text-lg font-bold text-fg">{v ?? '--'}</div>
                  <div className="text-dim">{k}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* projects */}
        <section id="projects" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <SectionTitle n="01" title="Projects" />
            <div className="space-y-24">
              {projects.map((p, i) => {
                const idea = ideas[p.slug]
                return (
                  <article key={p.slug} className="grid gap-8 lg:grid-cols-2 lg:items-start">
                    <SceneCanvas slug={p.slug} className={i % 2 ? 'lg:order-2' : ''} />
                    <div>
                      <p className="text-xs text-dim">
                        0{i + 1} · {p.year}
                      </p>
                      <h3 className="mt-1 text-2xl font-bold text-fg">{p.name}</h3>
                      <p className="mt-1 text-sm text-accent">{p.tag}</p>
                      {idea && (
                        <dl className="mt-5 space-y-4 text-sm leading-relaxed">
                          <div>
                            <dt className="text-xs text-dim">problem</dt>
                            <dd className="text-fg">{idea.problem}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-dim">idea</dt>
                            <dd className="text-fg">{idea.idea}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-dim">how</dt>
                            <dd>
                              <ul className="space-y-1 text-fg">
                                {idea.how.map((h) => (
                                  <li key={h}>
                                    <span className="text-accent">› </span>
                                    {h}
                                  </li>
                                ))}
                              </ul>
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-dim">result</dt>
                            <dd className="text-fg">{idea.result}</dd>
                          </div>
                        </dl>
                      )}
                      <div className="mt-5 flex flex-wrap gap-2">
                        {p.tech.map((t) => (
                          <Chip key={t}>{t}</Chip>
                        ))}
                      </div>
                      <div className="mt-5 flex flex-wrap gap-4 text-sm">
                        <a href={p.url} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">
                          source code ↗
                        </a>
                        {(EXTRA_LINKS[p.slug] ?? []).map(([label, href]) => (
                          <a key={href} href={href} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">
                            {label} ↗
                          </a>
                        ))}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* research */}
        <section id="research" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <SectionTitle n="02" title="Research & patents" />
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="border border-line p-6">
                <p className="text-xs text-accent">IEEE · ICISC 2025</p>
                <h3 className="mt-2 font-bold text-fg">IoT Fort: A Real-Time Zero Trust Security System for Residential Automation</h3>
                <p className="mt-2 text-sm text-dim">Sowmya H D, Likhith S J, Keerthana N M</p>
                <p className="text-sm text-dim">9th International Conference on Inventive Systems and Control, Coimbatore</p>
                <a href={DOI} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-accent underline underline-offset-4">
                  doi:10.1109/ICISC65841.2025.11188994 ↗
                </a>
              </div>
              <div className="border border-line p-6">
                <p className="text-xs text-accent">patent application · India</p>
                <h3 className="mt-2 font-bold text-fg">
                  Revive-Link: Offline mesh communication system for disaster management and women safety
                </h3>
                <p className="mt-2 text-sm text-dim">Application No. 202641020566 · filed Feb 2026 · published Mar 2026</p>
                <p className="text-sm text-dim">Project lead · status: awaiting request for examination</p>
              </div>
              <div className="border border-line p-6 lg:col-span-2">
                <p className="text-xs text-accent">in progress · Evasight</p>
                <h3 className="mt-2 font-bold text-fg">Adversarially robust, explainable network intrusion detection</h3>
                <p className="mt-2 text-sm text-dim">
                  Preliminary results · calibrated XGBoost, test split · evasion under realistic padding and delay attacks
                </p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <thead className="text-xs text-dim">
                      <tr className="border-b border-line">
                        <th className="py-2 font-normal">dataset</th>
                        <th className="py-2 font-normal">AUC</th>
                        <th className="py-2 font-normal">evasion at ε = 1.0</th>
                      </tr>
                    </thead>
                    <tbody className="text-fg">
                      {RESULTS.map(([d, auc, ev]) => (
                        <tr key={d} className="border-b border-line last:border-b-0">
                          <td className="py-2">{d}</td>
                          <td className="py-2">{auc}</td>
                          <td className="py-2 text-accent">{ev}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* skills */}
        <section id="skills" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <SectionTitle n="03" title="Skills" />
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {SKILLS.map(([group, items]) => (
                <div key={group}>
                  <p className="mb-3 text-xs text-accent">{group}</p>
                  <div className="flex flex-wrap gap-2">
                    {items.map((s) => (
                      <Chip key={s}>{s}</Chip>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* contact */}
        <section id="contact" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <SectionTitle n="04" title="Contact" />
            <p className="max-w-xl text-lg text-fg">
              <Typewriter text="Open to research assistant roles, internships and collaborations in security." speed={25} />
            </p>
            <div className="mt-8 flex flex-wrap gap-3 text-sm">
              <a href={`mailto:${EMAIL}`} className="bg-accent px-4 py-2 font-bold text-bg hover:opacity-90">
                {EMAIL}
              </a>
              <a href={GITHUB} target="_blank" rel="noreferrer" className="border border-line px-4 py-2 text-fg hover:border-accent">
                github ↗
              </a>
              <a href={LINKEDIN} target="_blank" rel="noreferrer" className="border border-line px-4 py-2 text-fg hover:border-accent">
                linkedin ↗
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-xs text-dim">
          <span>© 2026 Likhith S J · built with React, TypeScript and Canvas</span>
          <a href="#terminal" className="text-accent hover:underline">
            prefer a shell? open terminal mode →
          </a>
        </div>
      </footer>
    </div>
  )
}