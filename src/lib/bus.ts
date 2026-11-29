export type FxKind = 'matrix' | 'hack' | 'sl'

export const openInEditor = (name: string) => window.dispatchEvent(new CustomEvent('vim:open', { detail: name }))

export const runFx = (kind: FxKind) => window.dispatchEvent(new CustomEvent('fx:run', { detail: kind }))