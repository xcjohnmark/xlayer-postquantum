import type { ReactNode } from "react";

/**
 * The scanner frame (brand.md §9.1): four corners on the camera view. The camera itself arrives with the Scan screen;
 * the frame takes the video as its child.
 */
export function ScannerFrame({
  children,
  label = "Point the camera at a Pouch code",
}: {
  children?: ReactNode;
  label?: string;
}) {
  return (
    <figure className="scanner" aria-label={label}>
      {children}
    </figure>
  );
}
