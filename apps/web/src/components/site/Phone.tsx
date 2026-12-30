import type { ReactNode } from "react";

/**
 * The iPhone frame (public/site/iphone-17-pro.webp, CC BY 4.0: the footer credit and CREDITS.md ship with it). The app
 * inside is laid out at its real 402 × 874 size and scaled by a class (site.css), because the CSP forbids style
 * attributes. It is a picture of the app: named for screen readers, and nothing in it can be focused.
 */
export function Phone({ label, size, children }: { label: string; size: "hero" | "step"; children: ReactNode }) {
  return (
    <div className={size === "hero" ? "phone phone-hero" : "phone phone-step"} role="img" aria-label={label}>
      <span className="island" />
      <div className="screen" inert aria-hidden="true">
        {children}
      </div>
    </div>
  );
}

/** The same phone with a working screen (the simulator). On small screens the frame goes and the app fills the width. */
export function LivePhone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="phone phone-sim" aria-label={label}>
      <span className="island" />
      <div className="screen">{children}</div>
    </section>
  );
}

/** The phone's own status bar: 9:41, signal, Wi-Fi and battery. */
export function StatusBar() {
  return (
    <div className="sb">
      <span className="sb-t">9:41</span>
      <span />
      <span className="sb-i">
        <svg width="19" height="12" viewBox="0 0 19 12" aria-hidden="true">
          <rect x="0" y="8" width="3.2" height="4" rx="1" />
          <rect x="5" y="5.5" width="3.2" height="6.5" rx="1" />
          <rect x="10" y="3" width="3.2" height="9" rx="1" />
          <rect x="15" y="0" width="3.2" height="12" rx="1" />
        </svg>
        <svg width="17" height="12" viewBox="0 0 17 12" aria-hidden="true">
          <path d="M8.5 2.3c2.4 0 4.6.9 6.3 2.5l1.2-1.2A10.6 10.6 0 0 0 8.5.6 10.6 10.6 0 0 0 1 3.6l1.2 1.2a8.9 8.9 0 0 1 6.3-2.5Zm0 3.4c1.5 0 2.9.6 3.9 1.5l1.2-1.2a7.3 7.3 0 0 0-10.2 0l1.2 1.2c1-.9 2.4-1.5 3.9-1.5Zm0 3.4c.6 0 1.1.2 1.5.6L8.5 11.2 7 9.7c.4-.4.9-.6 1.5-.6Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden="true">
          <rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" />
          <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" opacity=".45" />
        </svg>
      </span>
    </div>
  );
}
