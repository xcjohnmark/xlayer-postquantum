"use client";

/** Scan or paste: a Pouch request, an X Layer address, or a payment link (product.md §5.3). The camera's picture never
 *  leaves the device. */

import { type Address, CASH, checkAddress, formatUnits, parseScanned, type Scanned, STOCKS } from "@app/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Field } from "./Field";
import { ScannerFrame } from "./Scanner";
import { recipientError } from "./SendScreen";
import { ErrorNote } from "./WelcomeScreen";

const dollars = new Set<string>(Object.values(CASH));
const stocks = new Set<string>(STOCKS.flatMap((s) => [s.token, s.xStock]));

/** Where a code leads, or why Pouch won't follow it. What it asks for goes after the #, which is never sent. */
export function destination(found: Scanned): { go: string } | { no: string } {
  if (found.kind === "refused") return { no: found.message };
  if (found.kind === "request" || found.kind === "checkout") {
    return /^0x[0-9a-fA-F]{64}$/.test(found.requestId)
      ? { go: `/${found.kind === "request" ? "pay" : "checkout"}/${found.requestId.toLowerCase()}` }
      : { no: "This link isn't a Pouch payment request." };
  }
  const bad = recipientError(found.address, "");
  if (bad) return { no: bad };
  const to = new URLSearchParams({ to: checksummed(found.address) });
  if (found.kind === "address") return { go: `/pay#${to}` };
  if (!found.token) return { no: "This code asks for OKB, which Pouch doesn't use. Ask for dollars or a stock." };
  if (stocks.has(found.token)) return { go: `/send#${to}` };
  if (!dollars.has(found.token)) return { no: "This code asks for a token Pouch doesn't know, so it won't pay it." };
  if (found.rawAmount) to.set("usd", formatUnits(found.rawAmount, 6));
  return { go: `/pay#${to}` };
}
const checksummed = (a: Address) => {
  const c = checkAddress(a);
  return c.ok ? c.checksummed : a;
};

export function ScanScreen() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [camera, setCamera] = useState<"off" | "on" | "refused">("off");
  const video = useRef<HTMLVideoElement>(null);

  const follow = useCallback(
    (value: string) => {
      const d = destination(
        parseScanned(value, new Set(["usepouch.xyz", "app.usepouch.xyz", window.location.hostname])),
      );
      if ("no" in d) {
        setError(d.no);
        return;
      }
      // A request's page is served through a rewrite, so it needs a full load.
      if (/^\/(pay|checkout)\//.test(d.go)) window.location.assign(d.go);
      else router.push(d.go);
    },
    [router],
  );

  useEffect(() => {
    if (camera !== "on") return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    const watch = async () => {
      const [{ default: read }, got] = await Promise.all([
        import("jsqr"),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }),
      ]);
      stream = got;
      const view = video.current;
      if (stopped || !view) {
        for (const t of got.getTracks()) t.stop();
        return;
      }
      view.srcObject = got;
      await view.play();
      let last = "";
      const look = () => {
        if (stopped) return;
        // Half a thousand pixels across is plenty for a code, and quick on an old phone.
        const width = Math.min(view.videoWidth, 512);
        const height = Math.round((view.videoHeight * width) / (view.videoWidth || 1)); // r1-ok: pixels
        if (context && width && height) {
          canvas.width = width;
          canvas.height = height;
          context.drawImage(view, 0, 0, width, height);
          const code = read(context.getImageData(0, 0, width, height).data, width, height);
          if (code?.data && code.data !== last) {
            last = code.data;
            follow(code.data);
          }
        }
        timer = setTimeout(look, 150);
      };
      look();
    };
    watch().catch(() => {
      if (!stopped) setCamera("refused");
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      for (const t of stream?.getTracks() ?? []) t.stop();
    };
  }, [camera, follow]);

  return (
    <div className="flow stack-panels">
      <h1 className="title">Scan</h1>
      {camera === "on" ? (
        <ScannerFrame>
          <video ref={video} playsInline muted />
        </ScannerFrame>
      ) : (
        <Button variant="primary" size="lg" block onClick={() => setCamera("on")}>
          Use the camera
        </Button>
      )}
      {camera === "refused" ? (
        <p className="muted">
          The camera isn't available. Allow it in your browser's settings, or paste the code below.
        </p>
      ) : null}
      {error ? <ErrorNote text={error} /> : null}
      <form
        className="stack-panels"
        onSubmit={(e) => {
          e.preventDefault();
          setError(undefined);
          follow(text);
        }}
      >
        <Field
          label="Or paste a link or an address"
          value={text}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            setError(undefined);
          }}
        />
        <Button type="submit" block disabled={!text.trim()}>
          Continue
        </Button>
      </form>
      <Link className="btn btn-ghost btn-block" href="/home">
        Back
      </Link>
    </div>
  );
}
