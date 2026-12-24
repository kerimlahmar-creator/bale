// Starts the page that this address is for. The header and the links are already in the HTML.
import { Component, StrictMode, type ComponentType, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { PageId } from "./pages.ts";
import { keepPlace, leadBack } from "./parts/keep.ts";
import "./style.css";

const load: Record<PageId, () => Promise<{ default: ComponentType }>> = {
  globe: () => import("./pages/globe.tsx"),
  lab: () => import("./pages/lab.tsx"),
  rwanda: () => import("./pages/rwanda.tsx"),
  scorecard: () => import("./pages/scorecard.tsx"),
  method: () => import("./pages/method.tsx"),
};

const Broken = ({ children }: { children: string }) => (
  <div className="frame">
    <h1 className="unseen">Bale</h1>
    <p className="notice" role="alert">
      {children} If that doesn’t help, your browser may be too old for it.
    </p>
  </div>
);

/** A mistake in a page's own code would leave the page empty, and an empty page says "Loading." for ever. */
class Whole extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  override render() {
    return this.state.broken ? <Broken>This page stopped working. Reload it.</Broken> : this.props.children;
  }
}

keepPlace();
leadBack();
const root = createRoot(document.getElementById("page")!);
load[document.documentElement.dataset.page as PageId]().then(
  ({ default: Page }) =>
    root.render(
      <StrictMode>
        <Whole>
          <Page />
        </Whole>
      </StrictMode>,
    ),
  // Happens when the site was updated while this page was open, or the connection dropped.
  () => root.render(<Broken>This page did not load. Check your connection and reload it.</Broken>),
);
