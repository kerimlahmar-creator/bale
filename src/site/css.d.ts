import "react";

declare module "react" {
  // Lets a component set the custom properties that style.css reads.
  interface CSSProperties {
    "--swatch"?: string;
    "--place"?: string;
  }
}
