// The equations of the method page. They are in MathML, the browser's own language for them, so they are set as in a book
// and can be read out.
import type { HTMLAttributes, ReactNode } from "react";

type Maths = HTMLAttributes<Element> & { display?: "block" };
declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements { math: Maths; mi: Maths; mn: Maths; mo: Maths; mtext: Maths; mrow: Maths; mfrac: Maths; msub: Maths; msup: Maths; msubsup: Maths; munder: Maths }
  }
}
export const Equation = ({ says, children }: { says: string; children: ReactNode }) => (
  <div className="equation">
    <dt>{says}</dt>
    <dd>
      <math display="block">{children}</math>
    </dd>
  </div>
);
/** One letter in a sentence, the same as in the equations. */
export const Letter = ({ children }: { children: string }) => (
  <math>
    <mi>{children}</mi>
  </math>
);
const IJ = () => (
  <mrow>
    <mi>i</mi>
    <mi>j</mi>
  </mrow>
);
/** A letter for one route, and to the power of `power`. */
export const Route = ({ of, power }: { of: string; power?: ReactNode }) =>
  power ? (
    <msubsup>
      <mi>{of}</mi>
      <IJ />
      <mrow>{power}</mrow>
    </msubsup>
  ) : (
    <msub>
      <mi>{of}</mi>
      <IJ />
    </msub>
  );
export const Sum = ({ over }: { over: string }) => (
  <munder>
    <mo>∑</mo>
    <mi>{over}</mi>
  </munder>
);
