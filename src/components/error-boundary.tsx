import { Component, type ErrorInfo, type ReactNode } from "react";
import { StatusScreen } from "@/components/molecules/status-screen";
import { Button } from "@/components/ui/button";

const RELOAD_FLAG = "activehive_chunk_reload";

/** A deploy replaces the hashed files an open tab is still trying to load. */
const isChunkLoadError = (error: Error) =>
  /dynamically imported module|Importing a module script failed|Loading chunk/i.test(
    error.message,
  );

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
    if (!isChunkLoadError(error)) return;
    // Reload once; the flag stops a loop if the file is really missing.
    const last = Number(sessionStorage.getItem(RELOAD_FLAG) ?? 0);
    if (Date.now() - last > 60_000) {
      sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
      window.location.reload();
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <StatusScreen
        title="Something went wrong"
        description="This page failed to load. Reloading usually fixes it."
      >
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Button variant="outline" onClick={() => window.location.assign("/")}>
          Go home
        </Button>
      </StatusScreen>
    );
  }
}
