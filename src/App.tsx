import { useState } from 'react'
import ContribTree from './components/ContribTree'
import Editor, { type Mode } from './components/Editor'
import Panel from './components/Panel'
import ProjectWheel from './components/ProjectWheel'
import StatusBar from './components/StatusBar'
import Terminal from './components/Terminal'
import Tracker, { type CamState } from './components/Tracker'
import { useGithub } from './lib/github'

export default function App() {
  const github = useGithub()
  const [mode, setMode] = useState<Mode>('NORMAL')
  const [cam, setCam] = useState<CamState>('off')
  const [alarm, setAlarm] = useState(false)

  return (
    <div className="flex min-h-full flex-col lg:h-full">
      <div className="grid flex-1 grid-cols-1 gap-2 p-2 lg:min-h-0 lg:grid-cols-[260px_1fr_340px]">
        <Panel title="projects" className="h-[440px] lg:h-auto">
          <ProjectWheel />
        </Panel>

        {/* on phones this column comes first: tree + terminal */}
        <div className="order-first grid gap-2 lg:order-none lg:min-h-0 lg:grid-rows-2">
          <Panel title="contributions" className="h-[320px] lg:h-auto">
            <ContribTree github={github} />
          </Panel>
          <Panel title="terminal" className="h-[380px] lg:h-auto">
            <Terminal />
          </Panel>
        </div>

        <div className="grid gap-2 lg:min-h-0 lg:grid-rows-2">
          <Panel title="tracker" className="h-[340px] lg:h-auto">
            <Tracker onState={setCam} onAlarm={setAlarm} />
          </Panel>
          <Panel title="editor" className="h-[400px] lg:h-auto">
            <Editor mode={mode} setMode={setMode} />
          </Panel>
        </div>
      </div>

      <StatusBar github={github} mode={mode} cam={cam} />

      {alarm && <div className="alarm-frame" aria-hidden="true" />}
    </div>
  )
}