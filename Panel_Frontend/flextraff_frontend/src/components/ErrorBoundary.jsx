// Catches render errors so one broken page does not blank the whole panel (F25).
import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Surface in the browser console for debugging; no PII is included
    console.error("UI error", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="p-8">
        <h1 className="text-2xl font-semibold text-red-400 mb-2">Something went wrong on this page.</h1>
        <p className="text-sm text-gray-400 mb-4">{String(this.state.error.message || this.state.error)}</p>
        <button
          type="button"
          className="px-4 py-2 rounded-lg bg-yellow-500 text-black font-semibold"
          onClick={() => this.setState({ error: null })}
        >
          Try again
        </button>
      </div>
    );
  }
}
