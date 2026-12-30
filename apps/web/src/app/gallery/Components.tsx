"use client";

import { type AmountInput, formatUsd, switchUnit, WAD } from "@app/shared";
import { useEffect, useState } from "react";
import { AfterHoursConsent } from "../../components/AfterHoursConsent";
import { AmountEntry, UnitSwitch } from "../../components/AmountEntry";
import { Button } from "../../components/Button";
import { Shares } from "../../components/Money";
import { PasskeySheet } from "../../components/PasskeySheet";
import { QrCode } from "../../components/QrCode";
import { QuoteTimer } from "../../components/QuoteTimer";
import { Receipt } from "../../components/Receipt";
import { Address, Recipient } from "../../components/Recipient";
import { ScannerFrame } from "../../components/Scanner";
import { markChanged, type PreviewLine, SpendPreview, YouKeep } from "../../components/SpendPreview";
import { ConfirmedChip, StatusSteps } from "../../components/Status";
import { iconShare } from "../../icons/generated";

// Sample values for the gallery only, as on docs/brand/screens (flows 1 and 3). Never shown in the product.
const AAPL = "AAPLx";
const ADDRESS = "0x7a3f4e1b02c9d8a6f53b1e70aa5c3b2d4e6f9c21";

function payLines(moved: boolean): PreviewLine[] {
  const sell = moved ? 106_600_000_000_000_000n : 106_200_000_000_000_000n;
  return [
    { id: "from", label: "Pay from", value: "AAPL", compare: "AAPL" },
    {
      id: "sell",
      label: "Sell",
      value: <Shares raw={sell} multiplierWad={WAD} ticker={AAPL} decimals={4} />,
      compare: sell.toString(),
    },
    {
      id: "price",
      label: "Price",
      value: moved ? "$225.71 · 0.75% below Fri" : "$226.10 · 0.58% below Fri",
      compare: moved ? "22571" : "22610",
    },
    { id: "fees", label: "Fees", value: "$0.12 + under $0.01", compare: "fees" },
  ];
}

export function ComponentsGallery() {
  const [moved, setMoved] = useState(false);
  const [lines, setLines] = useState<PreviewLine[]>(() => payLines(false));
  const [consent, setConsent] = useState(false);
  const [expires, setExpires] = useState<number | null>(null);
  const [amount, setAmount] = useState<AmountInput>({ unit: "shares", text: "0.2" });
  const [sheet, setSheet] = useState(false);
  useEffect(() => setExpires(Date.now() + 30_000), []);

  const refresh = () => {
    const next = !moved;
    setMoved(next);
    setLines((prev) => markChanged(prev, payLines(next)));
    setExpires(Date.now() + 30_000);
  };

  return (
    <>
      <h2 className="h2">Pay: spend preview, timer, consent</h2>
      <div className="flow stack-panels">
        <SpendPreview
          lines={[
            ...lines,
            {
              id: "timer",
              label: "Price held for",
              value: (
                <QuoteTimer
                  expiresAtMs={expires ?? 30_000}
                  nowMs={expires === null ? 18_000 : undefined}
                  onExpire={refresh}
                />
              ),
            },
          ]}
        />
        <YouKeep
          shares={<Shares raw={21_293_000_000_000_000_000n} multiplierWad={WAD} ticker={AAPL} />}
          usd={formatUsd(4_842_360_000n)}
        />
        <AfterHoursConsent
          checked={consent}
          onChange={setConsent}
          warning={
            <>
              <b>Market closed.</b> You’re selling at the weekend trading price, $1.31 below Friday’s close.
            </>
          }
          usesUpTo="This payment uses up to 0.1066 AAPL."
        />
        <Button variant="primary" size="lg" block disabled={!consent} onClick={() => setSheet(true)}>
          Pay $24.00
        </Button>
        {consent ? null : <p className="hint muted">Tick the box above to pay after hours.</p>}
        <Button onClick={refresh}>Refresh the quote (sample)</Button>
      </div>

      <h2 className="h2">Amount and keypad</h2>
      <div className="flow stack-panels">
        <UnitSwitch unit={amount.unit} onUnit={(u) => setAmount((a) => switchUnit(a, u))} ticker="AAPL" />
        <AmountEntry input={amount} onInput={setAmount} ticker="AAPL" hint="≈ $45.48 · $227.41 per share" />
      </div>

      <h2 className="h2">Recipient</h2>
      <div className="flow stack-panels">
        <Recipient
          address={ADDRESS}
          name="@kofi"
          receives={
            <>
              @kofi receives <b>AAPL</b>, as they chose. You’re sending AAPL, so nothing is converted.
            </>
          }
          firstTime
        />
        <p>
          Short form: <Address address={ADDRESS} short />
        </p>
      </div>

      <h2 className="h2">Sending → Paid</h2>
      <div className="flow stack-panels">
        <StatusSteps
          steps={[
            { label: "Signed with your quantum-safe key", state: "done" },
            { label: "Confirming on X Layer", state: "now" },
            { label: "Paid Café Mila", state: "todo" },
          ]}
        />
        <p>
          <ConfirmedChip seconds={2} />
        </p>
      </div>

      <h2 className="h2">Receive code and scanner</h2>
      <div className="flow stack-panels">
        <QrCode value="https://usepouch.xyz/pay/sample" label="QR code for a sample pay link" />
        <div className="sky-card">
          <ScannerFrame />
        </div>
      </div>

      <h2 className="h2">Receipt</h2>
      <div className="flow">
        <Receipt
          who="@kofi"
          headline="Sent to @kofi"
          amount={
            <span className="money money-lg">
              <Shares raw={200_000_000_000_000_000n} multiplierWad={WAD} ticker={AAPL} decimals={4} />
            </span>
          }
          status={<ConfirmedChip label="Sent" />}
          rows={[
            { label: "Date", value: "Thu 10 Dec, 2:41 PM" },
            { label: "Value", value: "$45.48" },
            { label: "Reference price", value: "$227.41 · 2:41 PM ET" },
            { label: "Market", value: "Open" },
            { label: "Pouch fee", value: "0.0010 AAPL" },
            { label: "Network fee", value: "Paid by Pouch" },
            { label: "Note", value: "Happy birthday!" },
            { label: "To", value: <Address address={ADDRESS} short /> },
          ]}
        />
        <Button icon={iconShare} block>
          Share receipt
        </Button>
      </div>

      <PasskeySheet
        open={sheet}
        title="Pay Café Mila $24.00"
        rows={[
          { label: "They receive", value: "$24.00 cash" },
          { label: "You sell", value: "up to 0.1066 AAPL" },
          { label: "After hours", value: "Accepted" },
        ]}
        onConfirm={() => setSheet(false)}
        onClose={() => setSheet(false)}
      />
    </>
  );
}
