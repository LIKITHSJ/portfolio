import ContribTree from './components/ContribTree'
import Panel from './components/Panel'
import StatusBar from './components/StatusBar'
import Terminal from './components/Terminal'
import { useGithub } from './lib/github'

export default function App() {
  const github = useGithub()

  return (
    <div className="flex h-full flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr_340px] gap-2 p-2">
        <Panel title="projects">
          <p className="text-dim">// project wheel goes here</p>
        </Panel>

        <div className="grid min-h-0 grid-rows-2 gap-2">
          <Panel title="contributions">
            <ContribTree github={github} />
          </Panel>
          <Panel title="terminal">
            <Terminal />
          </Panel>
        </div>

        <div className="grid min-h-0 grid-rows-2 gap-2">
          <Panel title="tracker">
            <p className="text-dim">// webcam + hand tracking</p>
          </Panel>
          <Panel title="editor">
            <p className="text-dim">// vim panel</p>
          </Panel>
        </div>
      </div>

      <StatusBar github={github} />
    </div>
  )
}