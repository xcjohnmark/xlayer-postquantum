"use client";

import { type ReactNode, useEffect, useState } from "react";
import { iconCheck, iconCopy, iconReceive, iconShare } from "../icons/generated";
import type { IconData } from "../icons/types";
import { Icon } from "./Icon";

/** A button whose icon turns into a check once the thing is done, and turns back after a moment. */
function DoneButton({
  icon,
  label,
  done,
  work,
  primary,
}: {
  icon: IconData;
  label: ReactNode;
  done: string;
  work: () => Promise<void> | void;
  primary?: boolean | undefined;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 2_000);
    return () => clearTimeout(t);
  }, [on]);
  return (
    <button
      type="button"
      className={primary ? "btn btn-primary btn-lg btn-block" : "btn btn-block"}
      onClick={() => {
        void Promise.resolve(work()).then(
          () => setOn(true),
          () => setOn(false),
        );
      }}
    >
      <span className="swap-icon" data-on={on ? "" : undefined}>
        <Icon icon={icon} />
        <Icon icon={iconCheck} />
      </span>
      <span aria-live="polite">{on ? done : label}</span>
    </button>
  );
}

export const CopyButton = ({ text, label, primary }: { text: string; label: ReactNode; primary?: boolean }) => (
  <DoneButton
    icon={iconCopy}
    label={label}
    done="Copied"
    primary={primary}
    work={() => navigator.clipboard.writeText(text)}
  />
);

/** Saves words as a file on this device. Nothing is sent anywhere. */
export const DownloadButton = ({ text, name, label }: { text: string; name: string; label: string }) => (
  <DoneButton
    icon={iconReceive}
    label={label}
    done="Saved"
    work={() => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    }}
  />
);

/** The device's own share sheet, where there is one. Shows nothing until that is known. */
export function ShareButton({ title, text, url, label }: { title: string; text: string; url?: string; label: string }) {
  const [able, setAble] = useState(false);
  useEffect(() => setAble(typeof navigator.share === "function"), []);
  if (!able) return null;
  return (
    <button
      type="button"
      className="btn btn-lg btn-block"
      onClick={() => navigator.share({ title, text, ...(url ? { url } : {}) }).catch(() => undefined)}
    >
      <Icon icon={iconShare} />
      <span>{label}</span>
    </button>
  );
}
