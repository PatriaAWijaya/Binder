declare module "@openbot/renderer-preview" {
  import type { JSX } from "@solidjs/web";

  export interface BINDERPlaygroundProps {
    variant?: "default" | "landing";
    theme?: "dark" | "light";
  }

  export function BINDERPlayground(props: BINDERPlaygroundProps): JSX.Element;
}
