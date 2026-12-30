import { Component } from "react";
import type { ReactNode } from "react";
import { captureException } from "@crashlens/sdk-browser";

type Props = { children: ReactNode; onReset: () => void };

class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    captureException(error);
  }

  reset = () => {
    this.props.onReset();
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p role="alert">
        The price could not be shown. <button onClick={this.reset}>Dismiss</button>
      </p>
    );
  }
}

export default ErrorBoundary;
