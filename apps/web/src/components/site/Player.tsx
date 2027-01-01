"use client";

/**
 * A phone on the website (brand.md §10.4). It runs the app's own screens on sample money and presses its own buttons
 * while someone looks at it. A click hands it over: from then on it is theirs to try. Nothing in it signs, sends, stores
 * or asks the network for anything.
 */

import { type AmountInput, amountValue, formatUsd } from "@app/shared";
import { type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { RangeKey } from "../../lib/chartWords";
import type { Order } from "../../lib/order";
import { InPhone } from "../../lib/useMedia";
import { AmountEntry, Pick } from "../AmountEntry";
import { ConnectArt, type Mark, StockMoves, StockPicks } from "../BringParts";
import { Button } from "../Button";
import { HomeView } from "../HomeView";
import { KeyArt } from "../KeyArt";
import { Landing } from "../Landing";
import { Money } from "../Money";
import { bigAmount, keeps, reviewRows, verb } from "../OrderReview";
import { Page } from "../Page";
import { PasskeyConfirm } from "../PasskeySheet";
import { Address, Avatar } from "../Recipient";
import { RequestReady } from "../RequestReady";
import { SentFace } from "../SentFace";
import { SetupStep } from "../SetupStep";
import { StockDoors } from "../StockDoors";
import { StockTile } from "../StockTile";
import { StatusBar } from "./StatusBar";
import {
  AAPL,
  CAFE,
  CAFE_ADDRESS,
  coffee,
  HOME,
  IN_OKX,
  payOrder,
  RATES,
  SELF,
  sampleHistory,
  shares,
} from "./samples";
import { type Step, useTour } from "./tour";

type At = "home" | "amount" | "sent" | "request" | "passkey" | "where" | "connect" | "pick" | "moving" | "arrived";
export type Start = At | "check";

const LABEL: Record<Start, string> = {
  home: "Pouch on a phone: one balance, how it moved, and the stocks and cash it is made of",
  check: "Pouch on a phone: checking a $24.00 payment to Café Mila, then paying it",
  amount: "Pouch on a phone: typing an amount and paying Café Mila",
  request: "Pouch on a phone: a request for $120.00, with its code and link",
  passkey: "Pouch on a phone: creating an account with a passkey",
  where: "Pouch on a phone: bringing stocks in from OKX Wallet",
  sent: "",
  connect: "",
  pick: "",
  moving: "",
  arrived: "",
};
const usd = (text: string): AmountInput => ({ unit: "usd", text });

export function Player({
  start,
  theme,
  steps,
  once,
}: {
  start: Start;
  theme: "light" | "dark";
  steps?: readonly Step[];
  /** Plays once and rests on its last screen. */
  once?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [run, setRun] = useState(0);
  const again = useCallback(() => setRun((n) => n + 1), []);
  const dot = useTour(box, steps, { off: live, once: !!once, again });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a picture that plays itself. A keyboard has the real app
    // biome-ignore lint/a11y/useKeyWithClickEvents: one link away, and nothing here is needed to read the page
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: it is a picture or a group, and both can have a name
    <div
      ref={box}
      className="phone"
      data-theme={theme}
      role={live ? "group" : "img"}
      aria-label={LABEL[start]}
      onClick={(e) => {
        if (live || !e.isTrusted) return;
        flushSync(() => setLive(true));
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("button, a, label");
        if (hit && box.current?.contains(hit)) hit.click();
      }}
    >
      <StatusBar />
      <div className="phone-screen" inert={!live} aria-hidden={!live}>
        <InPhone value={true}>
          <Screens key={run} start={start} />
        </InPhone>
      </div>
      <Finger dot={dot} />
    </div>
  );
}

const Finger = ({ dot }: { dot: RefObject<HTMLSpanElement | null> }) => (
  <span ref={dot} className="finger" aria-hidden="true" />
);

/** Runs things later, and never after the screen has gone. */
function useLater() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => {
      for (const t of all) clearTimeout(t);
      all.clear();
    };
  }, []);
  return useCallback((ms: number, work: () => void) => {
    timers.current.add(setTimeout(work, ms));
  }, []);
}

const LINKS: Record<string, At> = { "/pay": "amount", "/bring": "connect", "/home": "home", "/add-money": "where" };

function Screens({ start }: { start: Start }) {
  const later = useLater();
  const [at, setAt] = useState<At>(start === "check" ? "amount" : start);
  const [input, setInput] = useState<AmountInput>(usd(start === "check" ? "24" : ""));
  const [order, setOrder] = useState<Order | undefined>(() => (start === "check" ? payOrder(24_000_000n) : undefined));
  const [sheet, setSheet] = useState(start === "check");
  const [busy, setBusy] = useState(false);
  const [landed, setLanded] = useState(false);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [marks, setMarks] = useState<Mark[]>([]);

  const wait = (ms: number, then: () => void) => {
    setBusy(true);
    later(ms, () => {
      setBusy(false);
      then();
    });
  };
  const pay = () =>
    wait(900, () => {
      setSheet(false);
      setLanded(false);
      setAt("sent");
      later(1_300, () => setLanded(true));
    });
  const list = IN_OKX.filter((a) => !off.has(a.token));
  const move = (i: number) => {
    setAt("moving");
    setMarks(list.map((_, n) => (n < i ? "done" : n === i ? "ask" : "todo")));
    if (i === list.length) return later(500, () => setAt("arrived"));
    later(700, () => setMarks(list.map((_, n) => (n < i ? "done" : n === i ? "moving" : "todo"))));
    later(1_300, () => move(i + 1));
  };

  const screen = (): ReactNode => {
    if (at === "home") return <Home onAdd={() => setAt("where")} />;
    if (at === "amount") {
      const raw = amountValue(input).value;
      const gone = raw > 0n && raw <= 2_000_000_000n ? payOrder(raw) : undefined;
      const left = gone ? keeps(gone, RATES)?.value : undefined;
      return (
        <Page
          path="/pay"
          title={
            <>
              <Avatar name={CAFE} size="md" />
              {CAFE}
            </>
          }
          onBack={() => setAt("home")}
        >
          <div className="fill">
            <AmountEntry
              input={input}
              onInput={setInput}
              over={raw > 0n && !gone}
              pick={
                <Pick
                  label="Pay from"
                  mark={<StockTile token={AAPL.token} size="sm" />}
                  text="From AAPL"
                  value={AAPL.token}
                  onValue={() => undefined}
                  options={[{ value: AAPL.token, label: "AAPL" }]}
                />
              }
              hint={
                left
                  ? `You keep about ${left}`
                  : raw > 0n
                    ? "You can spend up to $2,000.00 here"
                    : `${shares(AAPL.raw, AAPL)} available`
              }
            />
            <Button
              variant="primary"
              size="lg"
              block
              disabled={!gone}
              onClick={() => {
                setOrder(gone);
                setSheet(true);
              }}
            >
              Continue
            </Button>
          </div>
        </Page>
      );
    }
    if (at === "sent" && order) {
      return (
        <Page path="/pay" onBack={() => setAt("home")}>
          <div className="fill sent">
            <SentFace
              landed={landed}
              to={
                <p className="who">
                  <b>{CAFE}</b> <Address address={CAFE_ADDRESS} short />
                </p>
              }
              amount={bigAmount(order, RATES)}
              words={landed ? "Paid" : "Confirming on X Layer"}
              keep={keeps(order, RATES)}
            />
            <div className="pair">
              <Button variant={landed ? "primary" : undefined} size="lg" onClick={() => setAt("home")}>
                {landed ? "Done" : "Close"}
              </Button>
            </div>
          </div>
        </Page>
      );
    }
    if (at === "request") {
      return (
        <Page path="/request" onBack={() => setAt("home")}>
          <RequestReady usdcRaw={120_000_000n} note="Saturday dinner" link="https://usepouch.xyz" />
        </Page>
      );
    }
    const back = () => setAt("where");
    const steps = () => {
      if (at === "passkey") {
        return (
          <SetupStep
            step={2}
            title="Lock it with your face or fingerprint"
            detail="Only you can move your money: every payment needs your quantum-safe key."
            foot={
              <Button variant="primary" size="lg" block busy={busy} onClick={() => wait(1_400, () => setAt("where"))}>
                Create passkey
              </Button>
            }
          >
            <KeyArt reading={busy} />
          </SetupStep>
        );
      }
      if (at === "connect") {
        return (
          <SetupStep
            back={back}
            title="Connect OKX Wallet once"
            detail="Tick the stocks you want in Pouch. Nothing stays connected."
            foot={
              <Button variant="primary" size="lg" block busy={busy} onClick={() => wait(900, () => setAt("pick"))}>
                Connect
              </Button>
            }
          >
            <ConnectArt />
          </SetupStep>
        );
      }
      if (at === "pick") {
        const total = list.reduce((n, a) => n + (a.valueUsdcRaw ?? 0n), 0n);
        return (
          <SetupStep
            back={back}
            title="Choose what to move"
            detail="Found in OKX Wallet"
            foot={
              <Button variant="primary" size="lg" block disabled={!list.length} onClick={() => move(0)}>
                Move {formatUsd(total)}
              </Button>
            }
          >
            <StockPicks
              found={IN_OKX}
              off={off}
              onFlip={(a) =>
                setOff((was) => {
                  const next = new Set(was);
                  if (!next.delete(a.token)) next.add(a.token);
                  return next;
                })
              }
            />
          </SetupStep>
        );
      }
      if (at === "moving") {
        return (
          <SetupStep title="Confirm in OKX Wallet" detail="Each stock is its own move.">
            <StockMoves list={list} marks={marks} />
          </SetupStep>
        );
      }
      if (at === "arrived") {
        return (
          <div className="setup">
            <div className="landed-in">
              <Landing landed />
              <h2 className="h2">In your Pouch</h2>
              <Money usdcRaw={list.reduce((n, a) => n + (a.valueUsdcRaw ?? 0n), 0n)} size="xl" />
            </div>
            <div className="stack-panels">
              <Button variant="primary" size="lg" block onClick={() => setAt("home")}>
                Go to Home
              </Button>
            </div>
          </div>
        );
      }
      return (
        <SetupStep step={4} title="Where are your stocks?">
          <StockDoors />
        </SetupStep>
      );
    };
    return <div className="bare">{steps()}</div>;
  };

  return (
    <div
      className="phone-in"
      onClickCapture={(e) => {
        const link = (e.target as Element).closest("a");
        if (!link) return;
        // A link here leads to another screen of this phone, never off the page.
        e.preventDefault();
        e.stopPropagation();
        const to = LINKS[new URL(link.href).pathname];
        if (to) setAt(to);
      }}
    >
      {screen()}
      {sheet && order ? (
        <div className="phone-over">
          <div className="sheet">
            <span className="grab" />
            <PasskeyConfirm
              title="Check this payment"
              rows={reviewRows(order, SELF, RATES)}
              keep={keeps(order, RATES)}
              confirmLabel={verb(order, SELF, RATES)}
              busy={busy}
              onConfirm={pay}
              onClose={() => {
                if (!busy) setSheet(false);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Home({ onAdd }: { onAdd: () => void }) {
  const [range, setRange] = useState<RangeKey>("1D");
  // The line ends now, which the page that was built ahead can't know.
  const [now, setNow] = useState<number>();
  useEffect(() => setNow(Math.floor(Date.now() / 1_000)), []); // r1-ok: a time
  const history = useMemo(() => (now ? sampleHistory(range, now) : undefined), [range, now]);
  const items = useMemo(() => (now ? [coffee(now)] : []), [now]);
  return (
    <HomeView
      data={HOME}
      onAdd={onAdd}
      line={{ range, onRange: setRange, history, failed: false, items, nameOf: () => CAFE }}
    />
  );
}
