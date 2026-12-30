"use client";

import { formatNetworkFee, formatUsd, WAD } from "@app/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  iconActivity,
  iconCheck,
  iconHome,
  iconNotifications,
  iconPay,
  iconScan,
  iconYou,
} from "../../icons/generated";
import { displayTicker } from "../../lib/display";
import { Button } from "../Button";
import { Cap } from "../Cap";
import { holdingLine } from "../HomeView";
import { Icon } from "../Icon";
import { MarketChip } from "../MarketChip";
import { Money, Shares } from "../Money";
import { QUICK_ACTIONS } from "../QuickActions";
import { QuoteTimer } from "../QuoteTimer";
import { Avatar } from "../Recipient";
import { SpendPreview, YouKeep } from "../SpendPreview";
import { ConfirmedChip, StatusSteps } from "../Status";
import { StatusBar } from "./Phone";
import { CAFE, KOFI, type SamplePayment, sampleHome, soldForDisplay } from "./samples";

// The app's screens in the site's phones (plan W1.3): the app's own components, with sample money and no live controls.
// Links and buttons are drawn with the same classes on spans, so the site never prefetches the app's screens.

const OPEN = { state: "open", label: "Market open" } as const;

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

export type HomeStep = "idle" | "pressed" | "paid" | "sent";

/** Home, with a request from Café Mila that gets paid and then a send to @kofi. Its sky is the live market's. */
export function HomePhone({ step }: { step: HomeStep }) {
  const paid = step === "paid" || step === "sent";
  const payments = [...(step === "sent" ? [KOFI] : []), ...(paid ? [CAFE] : [])];
  const home = sampleHome(payments);
  const balance = useCount(home.spendableUsdcRaw);
  return (
    <div className="app on">
      <Cap>
        <StatusBar />
        <div className="bar">
          <MarketChip />
          <span className="bar-end">
            <span className="ib">
              <Icon icon={iconScan} />
            </span>
            <span className="ib">
              <Icon icon={iconNotifications} />
            </span>
          </span>
        </div>
        <span className="cap-lbl">Spendable now</span>
        <Money usdcRaw={balance} size="xl" />
        <div className="quick-row">
          {QUICK_ACTIONS.map((a) => (
            <span key={a.label} className={a.primary ? "quick primary" : "quick"}>
              <span className="tile">
                <Icon icon={a.icon} size="lg" />
              </span>
              {a.label}
            </span>
          ))}
        </div>
      </Cap>
      <div className="body">
        <div className={paid ? "rq-wrap gone" : "rq-wrap"}>
          <div>
            <div className="panel">
              <div className="lbl">
                <span>Requests</span>
                <span>1</span>
              </div>
              <div className={step === "pressed" ? "rq pressed" : "rq"}>
                <Avatar name={CAFE.who} />
                <span className="row-main">
                  <b>{CAFE.who}</b>
                  <small>Flat white ×2</small>
                </span>
                <span className="row-end">
                  {formatUsd(CAFE.usdcRaw)}
                  <small>Pay</small>
                </span>
              </div>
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
            const moved = payments.some((p) => p.stock.token === s.token);
            return (
              // Keyed by the amount, so a payment from this stock restarts its flash.
              <div key={`${s.token}:${s.raw}`} className={moved ? "row flash" : "row"}>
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
          {payments.length === 0 ? <p className="note">Nothing yet today.</p> : null}
          {payments.map((p) => (
            <div key={p.who} className="row new">
              <Avatar name={p.who} />
              <span className="row-main">
                <b>{p.who}</b>
                <small>From {displayTicker(p.stock.ticker)} · just now</small>
              </span>
              <span className="row-end">
                −{formatUsd(p.usdcRaw)}
                <small className="ok">Confirmed</small>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="tabbar">
        {TABS.map((t, i) => (
          <span key={t.label} className={i === 0 ? "tab current" : "tab"}>
            <Icon icon={t.icon} size="lg" weight={i === 0 ? "fill" : "regular"} />
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function FlowCap({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Cap state={OPEN.state}>
      <StatusBar />
      <div className="bar">
        <b>{title}</b>
        <MarketChip market={OPEN} />
      </div>
      {children}
    </Cap>
  );
}

const sharesOf = (raw: bigint, p: SamplePayment) => (
  <Shares raw={raw} multiplierWad={WAD} ticker={p.stock.ticker} decimals={4} />
);

const keeps = (p: SamplePayment) => (
  <YouKeep
    shares={sharesOf(p.keepRaw, p)}
    usd={formatUsd(sampleHome([p]).stocks.find((s) => s.token === p.stock.token)?.valueUsdcRaw ?? 0n)}
  />
);

/** The pay preview, with the part the step talks about outlined. */
export function PayPhone({ highlight }: { highlight: "from" | "keep" }) {
  return (
    <div className={highlight === "from" ? "app on hl-from" : "app on hl-keep"}>
      <FlowCap title="Pay">
        <div className="hdr-mid">
          <Avatar name={CAFE.who} />
          <small>{CAFE.who} asks</small>
          <Money usdcRaw={CAFE.usdcRaw} size="lg" />
          <small>Flat white ×2</small>
        </div>
      </FlowCap>
      <div className="body">
        <div className="panel">
          <div className="lbl">
            <span>Pay with</span>
          </div>
          <div className="seg">
            {["AAPL", "MSFT", "TSLA"].map((t, i) => (
              <span key={t} className={i === 0 ? "seg-on" : undefined}>
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="panel">
          <SpendPreview
            bare
            lines={[
              { id: "pay", label: "You pay", value: formatUsd(CAFE.usdcRaw) },
              { id: "sell", label: "Sell", value: sharesOf(soldForDisplay(CAFE.soldRaw), CAFE) },
              { id: "fee", label: "Pouch fee · 0.5%", value: formatUsd(CAFE.feeUsdcRaw) },
              { id: "network", label: "Network fee", value: formatNetworkFee(2_000n) },
              { id: "timer", label: "Price held for", value: <QuoteTimer expiresAtMs={24_000} nowMs={0} /> },
            ]}
          />
          {keeps(CAFE)}
        </div>
      </div>
      <div className="cta">
        <Button variant="primary" size="lg" block>
          Pay {formatUsd(CAFE.usdcRaw)}
        </Button>
        <p className="note">{CAFE.who} gets dollars (USDC)</p>
      </div>
    </div>
  );
}

export function PayingPhone({ on }: { on: boolean }) {
  return (
    <div className={on ? "app on" : "app"}>
      <FlowCap title="Paying" />
      <div className="body body-mid">
        <div className="panel panel-pad">
          <StatusSteps
            steps={[
              { label: "Signed with your quantum-safe key", state: "done" },
              { label: "Confirming on X Layer", state: "now" },
              { label: `Paid ${CAFE.who}`, state: "todo" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

export function ConfirmedPhone({ on }: { on: boolean }) {
  return (
    <div className={on ? "app on" : "app"}>
      <FlowCap title="Receipt" />
      <div className="body">
        <div className="panel panel-pad paid">
          <span className={on ? "land go" : "land"}>
            <Icon icon={iconCheck} />
          </span>
          <span className="muted">Paid {CAFE.who}</span>
          <Money usdcRaw={CAFE.usdcRaw} size="lg" />
          <ConfirmedChip seconds={2} />
        </div>
        <div className="panel">
          <SpendPreview
            bare
            lines={[
              { id: "sold", label: "Sold", value: sharesOf(soldForDisplay(CAFE.soldRaw), CAFE) },
              { id: "got", label: "They got", value: `${formatUsd(CAFE.usdcRaw)} in USDC` },
              { id: "fee", label: "Pouch fee", value: formatUsd(CAFE.feeUsdcRaw) },
            ]}
          />
          {keeps(CAFE)}
        </div>
      </div>
      <div className="cta">
        <Button variant="primary" size="lg" block>
          Done
        </Button>
      </div>
    </div>
  );
}
