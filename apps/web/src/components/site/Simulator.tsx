"use client";

import { type Address, formatUsd } from "@app/shared";
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useReducer, useRef, useState } from "react";
import { iconCheck, iconInfo, iconRefresh } from "../../icons/generated";
import type { MarketNow } from "../../lib/market";
import { MOTION_OK } from "../../lib/useMedia";
import { AfterHoursConsent } from "../AfterHoursConsent";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { Money } from "../Money";
import { reviewRows } from "../OrderReview";
import { PasskeyConfirm } from "../PasskeySheet";
import { QuoteTimer } from "../QuoteTimer";
import { Avatar } from "../Recipient";
import type { PreviewLine } from "../SpendPreview";
import { LivePhone } from "./Phone";
import { CAFE, KOFI, shares, soldForDisplay } from "./samples";
import {
  CafeAsks,
  Choices,
  ConfirmingFace,
  HomeFace,
  Keeps,
  OPEN,
  OrderFace,
  ReceiptFace,
  Sold,
  STOCK_CHOICES,
  soldLines,
} from "./screens";
import {
  canReview,
  fresh,
  GAP_BPS,
  holdings,
  type Quoted,
  quoteFor,
  SELF,
  SEND_AMOUNTS,
  type Sim,
  type SimMarket,
  SWAP_AMOUNTS,
  sampleOf,
  step,
  type Task,
  tickerOf,
  whoOf,
} from "./simulation";

const MARKETS: { value: SimMarket; label: string; chip: MarketNow; close: string }[] = [
  { value: "open", label: "Open", chip: OPEN, close: "" },
  { value: "after", label: "After hours", chip: { state: "after", label: "After hours" }, close: "the 4:00 PM close" },
  {
    value: "closed",
    label: "Weekend",
    chip: { state: "closed", label: "Market closed" },
    close: "Friday’s 4:00 PM price",
  },
];
const TASKS: { task: Task; title: string; text: string }[] = [
  { task: "pay", title: `Pay ${CAFE.who} $24`, text: "From a stock. See what you keep." },
  { task: "send", title: `Send $25 to ${KOFI.who}`, text: "They get dollars. You choose the stock." },
  { task: "swap", title: "Swap TSLA for MSFT", text: "One stock into another, with one fee." },
];
const TITLES = { pay: "Pay", send: "Send", swap: "Swap" };

/** A passkey prompt, and X Layer confirming, take about this long. */
const SIGN_MS = 700;
const CONFIRM_MS = 1_800;
const TOAST_MS = 2_600;

const percent = (bps: bigint) => `${bps / 100n}.${(bps % 100n).toString().padStart(2, "0")}%`;

/** The confirm sheet, inside the phone. The screen behind it can't be reached until it closes. */
function PhoneSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
  };
  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a shortcut for the pointer; Cancel and Escape do the same */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: as above */}
      <div className="scrim" onClick={onClose} />
      <div className="sim-sheet" role="dialog" aria-label={label} tabIndex={-1} ref={sheet} onKeyDown={onKeyDown}>
        <i className="grab" aria-hidden="true" />
        {children}
      </div>
    </>
  );
}

/** The confirm sheet's lines, as the app builds them from the order (R18). Sample people have names, not addresses. */
export const sheetRows = (s: Sim, q: Quoted) =>
  reviewRows(q.order, SELF, []).map((r) => (r.label === "To" ? { ...r, value: whoOf(s.task) } : r));

/** What the order costs. The amount itself is the big number above, so "You keep" stays in view. */
function previewLines(s: Sim, q: Quoted, onExpire: () => void): PreviewLine[] {
  const from = sampleOf(s.from);
  const swap = q.order.kind === "conversion" ? q.order.swap : undefined;
  const least = q.order.kind === "conversion" ? q.order.conversion.amount : 0n;
  const costs: PreviewLine[] = [
    { id: "fee", label: "Pouch fee · 0.5%", value: formatUsd(q.fee) },
    { id: "network", label: "Network fee", value: "Paid by Pouch" },
    {
      id: "timer",
      label: "Price held for",
      value: s.expired ? "Expired" : <QuoteTimer expiresAtMs={s.expiresAtMs} onExpire={onExpire} />,
    },
  ];
  if (swap) {
    return [
      { id: "get", label: "You get about", value: shares(swap.about, sampleOf(s.to)) },
      { id: "least", label: "Never less than", value: shares(least, sampleOf(s.to)) },
      ...costs,
    ];
  }
  return [{ id: "sell", label: "Sell", value: <Sold stock={from} raw={q.gives} /> }, ...costs];
}

/** Everything "Try it" does: three tasks, a market switch, and a phone that follows the app's own rules. */
export function Simulator({ market }: { market: SimMarket }) {
  const [s, act] = useReducer(step, market, fresh);
  const [toast, setToast] = useState("");
  const screen = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);

  useEffect(() => {
    if (s.sheet !== "signing") return;
    const id = setTimeout(() => act({ do: "submit" }), SIGN_MS);
    return () => clearTimeout(id);
  }, [s.sheet]);
  useEffect(() => {
    if (s.screen !== "confirming") return;
    const id = setTimeout(() => act({ do: "confirm" }), CONFIRM_MS);
    return () => clearTimeout(id);
  }, [s.screen]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast]);

  // The button that was pressed is gone with its screen, so the keyboard moves to the new one. Never on load.
  const open = s.sheet !== "closed";
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the screen changes or the sheet closes
  useEffect(() => {
    if (pressed.current && !open) screen.current?.focus({ preventScroll: true });
  }, [s.screen, open]);
  const press = (work: () => void) => {
    pressed.current = true;
    setToast("");
    work();
  };

  const start = (task: Task) => press(() => act({ do: "start", task, now: Date.now() }));
  const onExpire = useCallback(() => act({ do: "expire" }), []);
  const onHome = () => press(() => act({ do: "home" }));
  const onButton = (button: string) => {
    if (button === "Home") return;
    if (button === "Send") return start("send");
    if (button !== "Pay") return setToast("That part is in the app. Here you can pay, send and swap.");
    if (s.done.includes("pay")) return setToast(`${CAFE.who} is paid. Try sending to ${KOFI.who}.`);
    start("pay");
  };

  const chip = MARKETS.find((m) => m.value === s.market) ?? MARKETS[0];
  const now = chip?.chip ?? OPEN;
  const last = s.today[0];
  const title = TITLES[s.task];

  const face = () => {
    if (s.screen === "home") {
      return (
        <HomeFace
          home={holdings(s.held)}
          asking={!s.done.includes("pay")}
          today={s.today}
          moved={last ? [s.from, ...(s.task === "swap" ? [s.to] : [])] : []}
          market={now}
          on={onButton}
        >
          <div className={toast ? "toast-in on" : "toast-in"} role="status">
            {toast}
          </div>
        </HomeFace>
      );
    }
    if (s.screen === "confirming") {
      const [doing, done] = {
        pay: ["Paying", `Paid ${CAFE.who}`],
        send: ["Sending", `Paid ${KOFI.who}`],
        swap: ["Swapping", "Swapped"],
      }[s.task] as [string, string];
      return <ConfirmingFace title={doing} last={done} market={now} />;
    }
    if (s.screen === "receipt" && s.signed) return <Receipt s={s} q={s.signed} market={now} onDone={onHome} />;
    return (
      <Order
        s={s}
        market={now}
        close={chip?.close ?? ""}
        onExpire={onExpire}
        onBack={onHome}
        onPick={(side, token) => press(() => act({ do: side, token, now: Date.now() }))}
        onAmount={(amount) => press(() => act({ do: "amount", amount, now: Date.now() }))}
        onConsent={(given) => act({ do: "consent", given })}
        onReview={() => press(() => act({ do: "review" }))}
        onRequote={() => press(() => act({ do: "requote", now: Date.now() }))}
      />
    );
  };
  const quoted = open ? quoteFor(s) : "";
  const signing = s.sheet === "signing";
  const cancel = () => press(() => act({ do: "cancel" }));

  return (
    <div className="try">
      <div className="side">
        <ol className="tasks">
          {TASKS.map((t, i) => {
            const done = s.done.includes(t.task);
            return (
              <li key={t.task}>
                <button
                  type="button"
                  className="task"
                  onClick={() => {
                    start(t.task);
                    // Beside the phone there is nothing to scroll to; above or below it there is.
                    if (matchMedia("(max-width: 899px)").matches) {
                      frame.current?.scrollIntoView({ behavior: matchMedia(MOTION_OK).matches ? "smooth" : "auto" });
                    }
                  }}
                >
                  <span className="n" data-done={done || undefined}>
                    {done ? <Icon icon={iconCheck} /> : i + 1}
                  </span>
                  <span>
                    <b>{t.title}</b>
                    <small>{t.text}</small>
                  </span>
                  {done ? <span className="visually-hidden">, done</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and legend the design doesn't draw */}
        <div className="mkt-switch" role="group" aria-labelledby="sim-market">
          <span id="sim-market" className="sim-label">
            Market in the simulator
          </span>
          <div className="opts">
            {MARKETS.map((m) => (
              <button
                key={m.value}
                type="button"
                data-sky={m.value}
                aria-pressed={m.value === s.market}
                onClick={() => act({ do: "market", market: m.value, now: Date.now() })}
              >
                <i aria-hidden="true" />
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="sim-frame" ref={frame}>
        <LivePhone label="Pouch simulator">
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and legend the design doesn't draw */}
          <div className="app on" role="group" aria-label={title} tabIndex={-1} ref={screen} inert={open}>
            {face()}
          </div>
          {open && typeof quoted !== "string" ? (
            <PhoneSheet label={`Confirm ${s.task === "swap" ? "swap" : "payment"}`} onClose={cancel}>
              <PasskeyConfirm
                title={s.task === "swap" ? "Confirm swap" : "Confirm payment"}
                rows={sheetRows(s, quoted)}
                busy={signing}
                onConfirm={() => act({ do: "sign" })}
                onClose={cancel}
              />
              <p className="note">In the app, your device asks for your face, finger or PIN here.</p>
            </PhoneSheet>
          ) : null}
        </LivePhone>
        <div className="sim-foot">
          <span className="sim-label">
            <Icon icon={iconInfo} />
            Simulator · sample money, nothing real moves
          </span>
          <button type="button" className="reset" onClick={() => press(() => act({ do: "reset" }))}>
            <Icon icon={iconRefresh} />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

function Order({
  s,
  market,
  close,
  onExpire,
  onBack,
  onPick,
  onAmount,
  onConsent,
  onReview,
  onRequote,
}: {
  s: Sim;
  market: MarketNow;
  /** What after-hours prices are compared with. */
  close: string;
  onExpire: () => void;
  onBack: () => void;
  onPick: (side: "from" | "to", token: Address) => void;
  onAmount: (amount: bigint) => void;
  onConsent: (given: boolean) => void;
  onReview: () => void;
  onRequote: () => void;
}) {
  const q = quoteFor(s);
  const from = sampleOf(s.from);
  const refused = typeof q === "string";
  const most = refused ? 0n : q.order.kind === "sale" ? q.order.sale.maxSold : q.gives;
  const heads = {
    pay: <CafeAsks />,
    send: (
      <>
        <Avatar name={KOFI.who} />
        <small>To {KOFI.who}</small>
        <Money usdcRaw={s.amount} size="lg" />
      </>
    ),
    swap: (
      <>
        <small>You give</small>
        <span className="money money-lg">{shares(s.amount, from)}</span>
      </>
    ),
  };
  const amounts = s.task === "swap" ? SWAP_AMOUNTS : SEND_AMOUNTS;
  const what = s.task === "swap" ? "swap" : "payment";
  const note = s.task === "swap" ? `You get wrapped ${tickerOf(s.to)}` : `${whoOf(s.task)} gets digital dollars`;
  return (
    <OrderFace
      title={TITLES[s.task]}
      market={market}
      onBack={onBack}
      head={heads[s.task]}
      choices={
        <>
          {s.task === "pay" ? null : (
            <Choices
              label="Amount"
              value={s.amount}
              onPick={onAmount}
              options={amounts.map((value) => ({
                value,
                label: s.task === "swap" ? shares(value, from) : formatUsd(value).replace(".00", ""),
              }))}
            />
          )}
          <Choices
            label={s.task === "pay" ? "Pay with" : s.task === "send" ? "Pay from" : "Swap from"}
            options={STOCK_CHOICES}
            value={s.from}
            onPick={(token) => onPick("from", token)}
          />
          {s.task === "swap" ? (
            <Choices label="To" options={STOCK_CHOICES} value={s.to} onPick={(token) => onPick("to", token)} />
          ) : null}
        </>
      }
      lines={refused ? [] : previewLines(s, q, onExpire)}
      keeps={refused ? null : <Keeps stock={from} raw={q.keeps} />}
      action={
        <>
          {/* Next to the button that waits for it, so it is never below the fold. */}
          {s.market === "open" || refused ? null : (
            <AfterHoursConsent
              checked={s.consent}
              onChange={onConsent}
              usesUpTo={`${tickerOf(s.from)} is trading ${percent(GAP_BPS[s.market])} below ${close}. This ${what} uses up to ${shares(soldForDisplay(most), from)}.`}
            />
          )}
          {s.expired ? (
            <Button variant="primary" size="lg" block onClick={onRequote}>
              Get a new quote
            </Button>
          ) : (
            <Button variant="primary" size="lg" block disabled={!canReview(s)} onClick={onReview}>
              {s.task === "swap" ? "Swap" : `${TITLES[s.task]} ${formatUsd(s.amount)}`}
            </Button>
          )}
        </>
      }
      note={s.market === "open" ? note : undefined}
    >
      {refused ? (
        <div className="banner banner-warning" role="alert">
          <span>{q}</span>
        </div>
      ) : null}
    </OrderFace>
  );
}

function Receipt({ s, q, market, onDone }: { s: Sim; q: Quoted; market: MarketNow; onDone: () => void }) {
  const from = sampleOf(s.from);
  const nowhere: PreviewLine = { id: "oklink", label: "OKLink", value: "Not in the simulator" };
  const keeps = <Keeps stock={from} raw={q.keeps} />;
  const common = { landed: true, market, onDone, keeps };
  if (q.order.kind === "conversion" && q.order.swap) {
    const got = shares(q.order.swap.about, sampleOf(s.to));
    const lines = [
      { id: "gave", label: "You gave", value: shares(q.gives, from) },
      { id: "fee", label: "Pouch fee", value: formatUsd(q.fee) },
      nowhere,
    ];
    return (
      <ReceiptFace {...common} what="You got" amount={<span className="money money-lg">{got}</span>} lines={lines} />
    );
  }
  return (
    <ReceiptFace
      {...common}
      what={`Paid ${whoOf(s.task)}`}
      amount={<Money usdcRaw={s.amount} size="lg" />}
      lines={[...soldLines(from, q.gives, s.amount, q.fee), nowhere]}
    />
  );
}
