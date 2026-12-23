import { Component, type ReactNode } from 'react';

// Catches a crash below it, so one broken part never leaves a white page.
export class Guard extends Component<{ children: ReactNode; fallback?: ReactNode; onError?: () => void }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.broken ? (this.props.fallback ?? null) : this.props.children;
  }
}
