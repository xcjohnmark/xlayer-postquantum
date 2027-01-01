"use client";

import { useEffect, useState } from "react";
import { type Appearance, currentAppearance, setAppearance } from "../lib/appearance";
import { Segmented } from "./AmountEntry";

const CHOICES: { value: Appearance; label: string }[] = [
  { value: "device", label: "Device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Light, dark, or whatever the device does (brand.md §4.6). */
export function AppearancePicker() {
  const [now, setNow] = useState<Appearance>();
  useEffect(() => setNow(currentAppearance()), []);
  return (
    <Segmented
      label="Appearance"
      value={now}
      onValue={(v) => {
        setAppearance(v);
        setNow(v);
      }}
      options={CHOICES}
    />
  );
}
