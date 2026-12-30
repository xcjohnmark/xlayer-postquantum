"use client";

import { useEffect, useState } from "react";
import { type Appearance, currentAppearance, setAppearance } from "../../lib/appearance";

const CHOICES: { value: Appearance; label: string }[] = [
  { value: "device", label: "Match device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function AppearancePicker() {
  const [now, setNow] = useState<Appearance | null>(null);
  useEffect(() => setNow(currentAppearance()), []);
  return (
    <fieldset className="theme-pick">
      <legend className="visually-hidden">Appearance</legend>
      {CHOICES.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-pressed={c.value === now}
          onClick={() => {
            setAppearance(c.value);
            setNow(c.value);
          }}
        >
          {c.label}
        </button>
      ))}
    </fieldset>
  );
}
