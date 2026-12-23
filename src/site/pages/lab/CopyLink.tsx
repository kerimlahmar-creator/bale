import { useEffect, useState } from "react";

/** Copies the address of what is on the form right now, even if the browser's own address is a moment behind. */
export function CopyLink({ link }: { link: () => string }) {
  const [state, setState] = useState<"copied" | "blocked">();
  useEffect(() => {
    if (!state) return;
    const back = setTimeout(() => setState(undefined), state === "copied" ? 2500 : 8000);
    return () => clearTimeout(back);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link());
      setState("copied");
    } catch {
      setState("blocked"); // no permission, or the page is not on https
    }
  }
  return (
    <>
      <button type="button" className="button copy" onClick={copy}>
        {state === "copied" ? "Link copied" : "Copy link"}
      </button>
      <span className={state === "blocked" ? "note" : "unseen"} role="status">
        {state === "copied" ? "Link copied" : state === "blocked" ? "This browser doesn’t let the page copy. The link is in the address bar." : ""}
      </span>
    </>
  );
}
