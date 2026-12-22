// Starts the page that this address is for. The header and the links are already in the HTML.
import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import type { PageId } from "./pages.ts";
import "./style.css";

const load: Record<PageId, () => Promise<{ default: ComponentType }>> = {
  globe: () => import("./pages/globe.tsx"),
  lab: () => import("./pages/lab.tsx"),
  rwanda: () => import("./pages/rwanda.tsx"),
  scorecard: () => import("./pages/scorecard.tsx"),
  method: () => import("./pages/method.tsx"),
};

const main = document.getElementById("page")!;
load[document.documentElement.dataset.page as PageId]().then(
  ({ default: Page }) =>
    createRoot(main).render(
      <StrictMode>
        <Page />
      </StrictMode>,
    ),
  () => {
    // Happens when the site was updated while this page was open, or the connection dropped.
    main.innerHTML = '<p class="frame">This page did not load. Check your connection and reload it.</p>';
  },
);
