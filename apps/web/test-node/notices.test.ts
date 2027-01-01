import { runInNewContext } from "node:vm";
import { beforeEach, expect, it, vi } from "vitest";
import { serviceWorker } from "../scripts/shell.mjs";

type Shown = { title: string; o: { body: string; tag: string; data: { url: string } } };
let on: Record<string, (event: unknown) => void>;
let shown: Shown[];
const openWindow = vi.fn();
beforeEach(() => {
  on = {};
  shown = [];
  openWindow.mockClear();
  const self = {
    addEventListener: (name: string, f: (event: unknown) => void) => {
      on[name] = f;
    },
    registration: { showNotification: async (title: string, o: Shown["o"]) => shown.push({ title, o }) },
    clients: { openWindow },
  };
  runInNewContext(serviceWorker({ version: "t", precache: [] }), { self });
});
const push = (data: unknown) =>
  on.push?.({
    data: { json: () => JSON.parse(typeof data === "string" ? data : JSON.stringify(data)) },
    waitUntil: () => {},
  });

it("a recovery notice opens Security, where it can be stopped", () => {
  push({ id: "a:1", kind: "recovery-started" });
  expect(shown[0]).toMatchObject({ title: "Someone is recovering your account", o: { tag: "a:1" } });
  on.notificationclick?.({ notification: { close: () => {}, data: shown[0]?.o.data }, waitUntil: () => {} });
  expect(openWindow).toHaveBeenCalledWith("/settings/security");
});

it("every kind the server sends has its own words, and none carries what the message carried", () => {
  const kinds = [
    "received",
    "paid",
    "sent",
    "sold",
    "swapped",
    "bought",
    "recovery-started",
    "recovery-stopped",
    "keys-changed",
  ];
  for (const kind of kinds) push({ id: kind, kind, title: "EVIL", body: "EVIL", url: "https://evil.example" });
  expect(shown).toHaveLength(kinds.length);
  expect(JSON.stringify(shown)).not.toMatch(/EVIL|evil|Something happened/);
});

it("something unreadable or unknown still shows a plain notice", () => {
  push("{");
  push({ id: 1, kind: "constructor" });
  expect(shown.map((s) => s.title)).toEqual(Array(2).fill("Something happened in your account"));
});
