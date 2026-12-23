// The few signs the site needs, drawn to match the 2 px lines around them.
const line = { fill: "none", stroke: "currentColor", strokeWidth: 2 } as const;

export const Down = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" {...line}>
    <path d="M2 4.5l5 5 5-5" />
  </svg>
);
export const Play = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
    <path d="M4 2l10 6-10 6z" />
  </svg>
);
export const Stop = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
    <path d="M3 2h4v12H3zM9 2h4v12H9z" />
  </svg>
);
export const Cross = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" {...line}>
    <path d="M2 2l8 8M10 2l-8 8" />
  </svg>
);
export const Check = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} strokeWidth={2.5}>
    <path d="M2.5 8.5l3.5 3.5 7.5-8" />
  </svg>
);
