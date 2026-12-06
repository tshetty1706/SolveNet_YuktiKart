import { Component } from "react";
import { AlertTriangle } from "lucide-react";

export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(`${this.props.name || "View"} failed:`, error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div data-testid={`error-boundary-${this.props.name || "view"}`} role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <p>This {this.props.name || "view"} could not be shown right now. The rest of the app still works. Try another view or refresh the page.</p>
      </div>
    );
  }
}
