"use client";

import { formatUsd, valueUsdcRaw, WAD } from "@app/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  iconActivity,
  iconBack,
  iconCheck,
  iconHome,
  iconNotifications,
  iconPay,
  iconScan,
  iconYou,
} from "../../icons/generated";
import { displayTicker } from "../../lib/display";
import type { MarketNow } from "../../lib/market";
import { Button } from "../Button";
import { Cap } from "../Cap";
import { holdingLine } from "../HomeView";
import { Icon } from "../Icon";
import { MarketChip } from "../MarketChip";
import { Money, Shares } from "../Money";
import { QUICK_ACTIONS } from "../QuickActions";
import { QuoteTimer } from "../QuoteTimer";
import { Avatar } from "../Recipient";
import { type PreviewLine, SpendPreview, YouKeep } from "../SpendPreview";
import { ConfirmedChip, StatusSteps } from "../Status";
import { StatusBar } from "./Phone";
import {
  CAFE,
  HELD,
  KOFI,
  type SampleHome,
  type SamplePayment,
  type SampleStock,
  sampleHome,
  soldForDisplay,
} from "./samples";

// The app's screens in the site's phones (plan W1.3, W2.1): the app's own components, with sample money. The hero and
// "How it works" show them as still pictures; the simulator passes handlers, which turn the same drawings into controls.
// Nothing here links into the app, so the site never prefetches its screens.

export const OPEN: MarketNow = { state: "open", label: "Market open" };

/** A real button when there is something to do, and the same drawing on a span when there isn't. */
function Tap({
  onTap,
  className,
  label,
  current,
  children,
}: {
  onTap?: (() => void) | undefined;
  className?: string | undefined;
  /** For a button that shows only an icon. */
  label?: string;
  /** The tab you are on. */
  current?: boolean;
  children: ReactNode;
}) {
  if (!onTap) return <span className={className}>{children}</span>;
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-current={current ? "page" : undefined}
      onClick={onTap}
    >
      {children}
    </button>
  );
}

/** Counts a USDC amount to its new value over 900 ms. The first value shows at once. */
function useCount(target: bigint): bigint {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const k = Math.min(1, Math.max(0, now - t0) / 900);
      const eased = BigInt(Math.round((1 - (1 - k) ** 3) * 1000)); // r1-ok: animation progress in thousandths
      from.current = start + ((target - start) * eased) / 1000n;
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

const TABS = [
  { label: "Home", icon: iconHome },
  { label: "Activity", icon: iconActivity },
  { label: "Pay", icon: iconPay },
  { label: "You", icon: iconYou },
];

/** A line under Today. */
export interface TodayLine {
  id: string | number;
  title: string;
  note: string;
  value: string;
}

/** Home: what can be spent, a request from Café Mila, the stocks and today's payments. */
export function HomeFace({
  home,
  asking,
  pressed,
  today,
  moved,
  market,
  on,
  children,
}: {
  home: SampleHome;
  /** Café Mila still waits for her $24. */
  asking: boolean;
  pressed?: boolean;
  today: readonly TodayLine[];
  /** Stocks whose amount just changed. */
  moved: readonly SampleStock["token"][];
  /** The live market when left out. */
  market?: MarketNow;
  /** Makes it work: what each button does, by its name. */
  on?: (button: string) => void;
  children?: ReactNode;
}) {
  const balance = useCount(home.spendableUsdcRaw);
  const tap = (button: string) => (on ? () => on(button) : undefined);
  return (
    <>
      <Cap {...(market ? { state: market.state } : {})}>
        <StatusBar />
        <div className="bar">
          <MarketChip {...(market ? { market } : {})} />
          <span className="bar-end">
            <Tap className="ib" label="Scan" onTap={tap("Scan")}>
              <Icon icon={iconScan} />
            </Tap>
            <Tap className="ib" label="Notifications" onTap={tap("Notifications")}>
              <Icon icon={iconNotifications} />
            </Tap>
          </span>
        </div>
        <span className="cap-lbl">Spendable now</span>
        <Money usdcRaw={balance} size="xl" />
        <div className="quick-row">
          {QUICK_ACTIONS.map((a) => (
            <Tap key={a.label} className={a.primary ? "quick primary" : "quick"} onTap={tap(a.label)}>
              <span className="tile">
                <Icon icon={a.icon} size="lg" />
              </span>
              {a.label}
            </Tap>
          ))}
        </div>
      </Cap>
      <div className="body">
        <div className={asking ? "rq-wrap" : "rq-wrap gone"} inert={!asking}>
          <div>
            <div className="panel">
              <div className="lbl">
                <span>Requests</span>
                <span>1</span>
              </div>
              <Tap className={pressed ? "rq pressed" : "rq"} onTap={tap("Pay")}>
                <Avatar name={CAFE.who} />
                <span className="row-main">
                  <b>{CAFE.who}</b>
                  <small>Flat white ×2</small>
                </span>
                <span className="row-end">
                  {formatUsd(CAFE.usdcRaw)}
                  <small>Pay</small>
                </span>
              </Tap>
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="lbl">
            <span>Your money</span>
            <span>{home.stocks.length}</span>
          </div>
          {home.stocks.map((s) => {
            const t = displayTicker(s.ticker);
            return (
              // Keyed by the amount, so a payment from this stock restarts its flash.
              <div key={`${s.token}:${s.raw}`} className={moved.includes(s.token) ? "row flash" : "row"}>
                <span className="tk">{t.slice(0, 2)}</span>
                <span className="row-main">
                  <b className="ticker">{t}</b>
                  <small>
                    {holdingLine(s.token, <Shares raw={s.raw} multiplierWad={WAD} ticker={s.ticker} decimals={4} />)}
                  </small>
                </span>
                <span className="row-end">{formatUsd(s.valueUsdcRaw)}</span>
              </div>
            );
          })}
        </div>
        <div className="panel">
          <div className="lbl">
            <span>Today</span>
          </div>
          {today.length === 0 ? <p className="note">Nothing yet today.</p> : null}
          {today.map((e) => (
            <div key={e.id} className="row new">
              <Avatar name={e.title} />
              <span className="row-main">
                <b>{e.title}</b>
                <small>{e.note}</small>
              </span>
              <span className="row-end">
                {e.value}
                <small className="ok">Confirmed</small>
              </span>
            </div>
          ))}
        </div>
      </div>
      {children}
      <div className="tabbar">
        {TABS.map((t, i) => (
          <Tap key={t.label} className={i === 0 ? "tab current" : "tab"} current={i === 0} onTap={tap(t.label)}>
            <Icon icon={t.icon} size="lg" weight={i === 0 ? "fill" : "regular"} />
            {t.label}
          </Tap>
        ))}
      </div>
    </>
  );
}

export type HomeStep = "idle" | "pressed" | "paid" | "sent";

/** The hero's Home: Café Mila's request gets paid, then @kofi gets $25. Its sky is the live market's. */
export function HomePhone({ step }: { step: HomeStep }) {
  const paid = step === "paid" || step === "sent";
  const payments = [...(step === "sent" ? [KOFI] : []), ...(paid ? [CAFE] : [])];
  return (
    <div className="app on">
      <HomeFace
        home={sampleHome(payments)}
        asking={!paid}
        pressed={step === "pressed"}
        moved={payments.map((p) => p.stock.token)}
        today={payments.map((p) => ({
          id: p.who,
          title: p.who,
          note: `From ${displayTicker(p.stock.ticker)} · just now`,
          value: `−${formatUsd(p.usdcRaw)}`,
        }))}
      />
    </div>
  );
}

/** The sky cap of a money screen: its title, the market, and a way back when there is one. */
function FlowCap({
  title,
  market = OPEN,
  onBack,
  children,
}: {
  title: string;
  market?: MarketNow | undefined;
  onBack?: (() => void) | undefined;
  children?: ReactNode;
}) {
  return (
    <Cap state={market.state}>
      <StatusBar />
      <div className="bar">
        {onBack ? (
          <Tap className="ib" label="Back" onTap={onBack}>
            <Icon icon={iconBack} />
          </Tap>
        ) : null}
        <b>{title}</b>
        <MarketChip market={market} />
      </div>
      {children}
    </Cap>
  );
}

/** A row of choices, one of them on. */
export function Choices<T extends string | bigint>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onPick?: (value: T) => void;
}) {
  return (
    <>
      <div className="lbl">
        <span>{label}</span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and legend the design doesn't draw */}
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) =>
          onPick ? (
            <button key={o.label} type="button" aria-pressed={o.value === value} onClick={() => onPick(o.value)}>
              {o.label}
            </button>
          ) : (
            <span key={o.label} className={o.value === value ? "seg-on" : undefined}>
              {o.label}
            </span>
          ),
        )}
      </div>
    </>
  );
}

export const STOCK_CHOICES = HELD.map((s) => ({ value: s.token, label: displayTicker(s.ticker) }));

/** What stays of a sample stock, in shares and at its last price. */
export function Keeps({ stock, raw }: { stock: SampleStock; raw: bigint }) {
  return (
    <YouKeep
      shares={<Shares raw={raw} multiplierWad={WAD} ticker={stock.ticker} decimals={4} />}
      usd={formatUsd(valueUsdcRaw(raw, stock.priceE8))}
    />
  );
}

/** A money screen before it is signed: who and how much, the choices, what it costs and what stays. */
export function OrderFace({
  title,
  market,
  onBack,
  head,
  choices,
  lines,
  keeps,
  children,
  action,
  note,
}: {
  title: string;
  market?: MarketNow;
  onBack?: () => void;
  head: ReactNode;
  choices: ReactNode;
  lines: readonly PreviewLine[];
  keeps: ReactNode;
  children?: ReactNode;
  action: ReactNode;
  note?: string | undefined;
}) {
  return (
    <>
      <FlowCap title={title} market={market} onBack={onBack}>
        <div className="hdr-mid">{head}</div>
      </FlowCap>
      <div className="body">
        <div className="panel">{choices}</div>
        <div className="panel">
          <SpendPreview bare lines={lines} />
          {keeps}
        </div>
        {children}
      </div>
      <div className="cta">
        {action}
        {note ? <p className="note">{note}</p> : null}
      </div>
    </>
  );
}

export const CafeAsks = () => (
  <>
    <Avatar name={CAFE.who} />
    <small>{CAFE.who} asks</small>
    <Money usdcRaw={CAFE.usdcRaw} size="lg" />
    <small>Flat white ×2</small>
  </>
);

/** The shares a payment sells, rounded up for display, so a preview never shows less than is sold. */
export const Sold = ({ stock, raw }: { stock: SampleStock; raw: bigint }) => (
  <Shares raw={soldForDisplay(raw)} multiplierWad={WAD} ticker={stock.ticker} decimals={4} />
);

const payLines = (p: SamplePayment): PreviewLine[] => [
  { id: "pay", label: "You pay", value: formatUsd(p.usdcRaw) },
  { id: "sell", label: "Sell", value: <Sold stock={p.stock} raw={p.soldRaw} /> },
  { id: "fee", label: "Pouch fee · 0.5%", value: formatUsd(p.feeUsdcRaw) },
  { id: "network", label: "Network fee", value: "Paid by Pouch" },
  { id: "timer", label: "Price held for", value: <QuoteTimer expiresAtMs={24_000} nowMs={0} /> },
];

/** The pay preview, with the part the step talks about outlined. */
export function PayPhone({ highlight }: { highlight: "from" | "keep" }) {
  return (
    <div className={highlight === "from" ? "app on hl-from" : "app on hl-keep"}>
      <OrderFace
        title="Pay"
        head={<CafeAsks />}
        choices={<Choices label="Pay with" options={STOCK_CHOICES} value={CAFE.stock.token} />}
        lines={payLines(CAFE)}
        keeps={<Keeps stock={CAFE.stock} raw={CAFE.keepRaw} />}
        action={
          <Button variant="primary" size="lg" block>
            Pay {formatUsd(CAFE.usdcRaw)}
          </Button>
        }
        note={`${CAFE.who} gets digital dollars`}
      />
    </div>
  );
}

/** After signing, until X Layer confirms. */
export function ConfirmingFace({ title, last, market }: { title: string; last: string; market?: MarketNow }) {
  return (
    <>
      <FlowCap title={title} market={market} />
      <div className="body body-mid">
        <div className="panel panel-pad">
          <StatusSteps
            steps={[
              { label: "Signed with your quantum-safe key", state: "done" },
              { label: "Confirming on X Layer", state: "now" },
              { label: last, state: "todo" },
            ]}
          />
        </div>
      </div>
    </>
  );
}

export function PayingPhone({ on }: { on: boolean }) {
  return (
    <div className={on ? "app on" : "app"}>
      <ConfirmingFace title="Paying" last={`Paid ${CAFE.who}`} />
    </div>
  );
}

/** The receipt, with the check stamped in. */
export function ReceiptFace({
  what,
  amount,
  landed,
  lines,
  keeps,
  market,
  onDone,
}: {
  /** "Paid Café Mila" */
  what: string;
  amount: ReactNode;
  landed: boolean;
  lines: readonly PreviewLine[];
  keeps: ReactNode;
  market?: MarketNow;
  onDone?: () => void;
}) {
  return (
    <>
      <FlowCap title="Receipt" market={market} />
      <div className="body">
        <div className="panel panel-pad paid">
          <span className={landed ? "land go" : "land"}>
            <Icon icon={iconCheck} />
          </span>
          <span className="muted">{what}</span>
          {amount}
          <ConfirmedChip seconds={2} />
        </div>
        <div className="panel">
          <SpendPreview bare lines={lines} />
          {keeps}
        </div>
      </div>
      <div className="cta">
        <Button variant="primary" size="lg" block onClick={onDone}>
          Done
        </Button>
      </div>
    </>
  );
}

/** What a payment's receipt says: from the holding sold to the fee. */
export const soldLines = (stock: SampleStock, sold: bigint, usdcRaw: bigint, fee: bigint): PreviewLine[] => [
  { id: "sold", label: "Sold", value: <Sold stock={stock} raw={sold} /> },
  { id: "got", label: "They got", value: `${formatUsd(usdcRaw)} in USDC` },
  { id: "fee", label: "Pouch fee", value: formatUsd(fee) },
];

export function ConfirmedPhone({ on }: { on: boolean }) {
  return (
    <div className={on ? "app on" : "app"}>
      <ReceiptFace
        what={`Paid ${CAFE.who}`}
        amount={<Money usdcRaw={CAFE.usdcRaw} size="lg" />}
        landed={on}
        lines={soldLines(CAFE.stock, CAFE.soldRaw, CAFE.usdcRaw, CAFE.feeUsdcRaw)}
        keeps={<Keeps stock={CAFE.stock} raw={CAFE.keepRaw} />}
      />
    </div>
  );
}
