"use client";

import { useEffect, useRef, useState } from "react";
import { MOTION_OK, useMedia } from "../../lib/useMedia";
import { Phone } from "./Phone";
import { HomePhone, type HomeStep } from "./screens";

const SCRIPT: { at: number; step: HomeStep }[] = [
  { at: 1_500, step: "pressed" },
  { at: 2_000, step: "paid" },
  { at: 5_400, step: "sent" },
];
const LOOP_MS = 9_600;

/** Home under the live sky, on a loop while it is on screen: a payment lands in Today. Still when motion is reduced. */
export function HeroPhone() {
  const box = useRef<HTMLDivElement>(null);
  const motion = useMedia(MOTION_OK);
  const [visible, setVisible] = useState(false);
  const [run, setRun] = useState(0);
  const [step, setStep] = useState<HomeStep>("idle");

  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e?.isIntersecting ?? false));
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new run restarts the script
  useEffect(() => {
    setStep("idle");
    if (!motion || !visible) return;
    const timers = SCRIPT.map((s) => setTimeout(() => setStep(s.step), s.at));
    timers.push(setTimeout(() => setRun((r) => r + 1), LOOP_MS));
    return () => timers.forEach(clearTimeout);
  }, [motion, visible, run]);

  return (
    <div className="hero-phone" ref={box}>
      <Phone size="hero" label="Pouch’s Home screen: what you can spend, a request from Café Mila, and your stocks.">
        <HomePhone key={run} step={step} />
      </Phone>
    </div>
  );
}
