import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode; fallback: ReactNode }
type State = { failed: boolean }

/** Keeps a WebGL or asset failure from blanking the page: falls back to the poster. */
export class SceneBoundary extends Component<Props, State> {
  state: State = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { /* the poster stands in; nothing else to do */ }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
