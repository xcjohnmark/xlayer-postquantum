"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { iconCheck } from "../../icons/generated";
import { useMedia } from "../../lib/useMedia";
import { Icon } from "../Icon";
import { Phone } from "./Phone";
import { ConfirmedPhone, PayingPhone, PayPhone } from "./screens";

/** The pinned stage needs motion and enough height for a whole card; otherwise the three cards simply stack. */
const PIN = "(prefers-reduced-motion: no-preference) and (min-height: 700px)";

const STEPS: { title: string; text: string; points: [string, string]; label: string }[] = [
  {
    title: "Choose what to pay with",
    text: "Pick a stock, or let Pouch choose. Cash goes first if you have it. You never pick a token or a network.",
    points: ["Any stock you hold", "Cash first, if you have it"],
    label: "The Pay screen, with the choice of stock outlined.",
  },
  {
    title: "See exactly what you keep",
    text: "Before you confirm: the price, the 0.5% fee, the network fee and how much stock stays with you. The quote holds for 30 seconds.",
    points: ["0.5% fee, shown every time", "“You keep” before you sign"],
    label: "The Pay screen, with the line that says what you keep outlined.",
  },
  {
    title: "Confirmed, in seconds",
    text: "You sign once with your quantum-safe key. Pouch sells just enough, they get dollars, and you see Confirmed only when it’s onchain.",
    points: ["One quantum-safe signature", "Confirmed only when onchain"],
    label: "The receipt: Café Mila is paid, and the payment is confirmed.",
  },
];

/**
 * Three cards that stack as you scroll: a sticky stage and the scroll position, never a captured wheel or touch
 * (plan W1.4). Transforms go through the CSSOM.
 */
export function HowItWorks() {
  const stack = useRef<HTMLDivElement>(null);
  const pinned = useMedia(PIN);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    const el = stack.current;
    if (!pinned || !el) return;
    const cards = [...el.querySelectorAll<HTMLElement>(".hcard")];
    const bars = [...el.querySelectorAll<HTMLElement>(".hprog i")];
    const last = cards.length - 1;
    let shown = 0;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const target = () => {
      const total = el.offsetHeight - innerHeight;
      const raw = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / total));
      return Math.min(last, Math.max(0, raw * (cards.length + 0.3) - 0.45));
    };
    const paint = (p: number) => {
      const side = Math.min(90, innerWidth * 0.07);
      cards.forEach((c, i) => {
        const d = p - i;
        const e = Math.min(1, Math.max(0, -d));
        c.style.transform =
          d < 0
            ? `translate3d(0, ${e * innerHeight * 0.95}px, 0) scale(${1 - e * 0.08}) rotate(${e * 3}deg)`
            : `translate3d(${-d * side}px, ${-d * 26}px, 0) scale(${1 - d * 0.07}) rotate(${-d * 2.2}deg)`;
        c.style.setProperty("--dim", String(d < 0 ? 0 : Math.min(0.55, d * 0.45)));
      });
      bars.forEach((b, i) => {
        b.style.setProperty("--f", String(Math.max(0, Math.min(1, p - i + 1))));
      });
      // Step 3 plays Paying, then Confirmed, and rewinds when you scroll back up.
      if (p > 1.6) timer ??= setTimeout(() => setLanded(true), 1_200);
      else if (p < 1.3 && timer) {
        clearTimeout(timer);
        timer = undefined;
        setLanded(false);
      }
    };
    const loop = () => {
      const t = target();
      shown = Math.abs(t - shown) < 0.0005 ? t : shown + (t - shown) * 0.14;
      paint(shown);
      raf = shown === t ? 0 : requestAnimationFrame(loop);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    shown = target();
    paint(shown);
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    return () => {
      removeEventListener("scroll", kick);
      removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      setLanded(false);
      for (const c of cards) c.style.removeProperty("transform");
    };
  }, [pinned]);

  const confirmed = !pinned || landed;
  const phones: ReactNode[] = [
    <PayPhone key="from" highlight="from" />,
    <PayPhone key="keep" highlight="keep" />,
    <div key="paid">
      <PayingPhone on={!confirmed} />
      <ConfirmedPhone on={confirmed} />
    </div>,
  ];

  return (
    <div className="stack" ref={stack} data-pinned={pinned ? "" : undefined}>
      <div className="stage">
        {STEPS.map((s, i) => (
          <article key={s.title} className="hcard">
            <div>
              <span className="hn" aria-hidden="true">
                0{i + 1}
                <small>/ 03</small>
              </span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <ul>
                {s.points.map((p) => (
                  <li key={p}>
                    <Icon icon={iconCheck} />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <Phone size="step" label={s.label}>
              {phones[i]}
            </Phone>
            <span className="dim" />
          </article>
        ))}
        <div className="hprog" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}
