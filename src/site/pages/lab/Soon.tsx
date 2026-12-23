import { Fragment } from "react";

/** Where a range will be. It is there for half a second at a time, so it says little to the eye and enough to the ear. */
const Soon = () => (
  <>
    <span aria-hidden="true">…</span>
    <span className="unseen">being worked out</span>
  </>
);

/** A range in a table, or the place where it will be. It wraps only after its "to". */
export const Spread = ({ text }: { text?: string }) =>
  text === undefined ? (
    <Soon />
  ) : (
    text.split(" to ").map((end, n) => (
      <Fragment key={n}>
        {n > 0 && " to "}
        <span className="end">{end}</span>
      </Fragment>
    ))
  );
