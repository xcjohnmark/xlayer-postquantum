"use client";

import { type AmountInput, STOCKS, switchUnit, WAD } from "@app/shared";
import { useState } from "react";
import { AfterHoursConsent } from "../../components/AfterHoursConsent";
import { AmountEntry, Pick, UnitSwitch } from "../../components/AmountEntry";
import { Button } from "../../components/Button";
import { CopyButton } from "../../components/CopyButton";
import { Landing } from "../../components/Landing";
import { MarketChip } from "../../components/MarketChip";
import { HideSwitch, See } from "../../components/Mine";
import { Keep, Money, Shares } from "../../components/Money";
import { Way } from "../../components/Moved";
import { PasskeySheet } from "../../components/PasskeySheet";
import { QrCode } from "../../components/QrCode";
import { Receipt } from "../../components/Receipt";
import { Address, Avatar } from "../../components/Recipient";
import { ScannerFrame } from "../../components/Scanner";
import { ConfirmedChip, StatusSteps, Wait } from "../../components/Status";
import { CashDisc, StockTile } from "../../components/StockTile";
import type { MarketNow } from "../../lib/market";

// Sample values for the gallery only, as in docs/brand/v2. Never shown in the product.
const ADDRESS = "0x7a3f4e1b02c9d8a6f53b1e70aa5c3b2d4e6f9c21";
const MARKETS: MarketNow[] = [
  { state: "pre", label: "Opens 9:30 AM ET" },
  { state: "open", label: "US market open" },
  { state: "after", label: "US market after hours" },
  { state: "closed", label: "US market closed" },
];

export function ComponentsGallery() {
  const [consent, setConsent] = useState(false);
  const [amount, setAmount] = useState<AmountInput>({ unit: "usd", text: "24" });
  const [sheet, setSheet] = useState(false);
  const [landed, setLanded] = useState(false);
  return (
    <>
      <h2 className="h2">Market</h2>
      <p className="stack-l">
        {MARKETS.map((m) => (
          <MarketChip key={m.state} market={m} />
        ))}
      </p>

      <h2 className="h2">Stocks, cash and people</h2>
      <p>
        {STOCKS.map((s) => (
          <StockTile key={s.token} token={s.token} />
        ))}
        <CashDisc />
        <Avatar name="Ada Obi" />
        <Avatar />
      </p>
      <p>
        <Way down={false}>0.24%</Way> <Way down>1.10%</Way>
      </p>

      <h2 className="h2">Your own amounts, which the eye puts away</h2>
      <div className="flow stack-panels">
        <div className="bal">
          <div className="cap-row">
            <p className="cap-lbl">Spendable</p>
            <See />
          </div>
          <Money usdcRaw={7_309_910_000n} size="xl" mine />
        </div>
        <Keep left={{ label: "You keep about", value: "9.9288 AAPL" }} />
        <HideSwitch />
      </div>

      <h2 className="h2">Amount and keypad</h2>
      <div className="flow stack-panels">
        <UnitSwitch unit={amount.unit} onUnit={(u) => setAmount((a) => switchUnit(a, u))} ticker="AAPL" />
        <AmountEntry
          input={amount}
          onInput={setAmount}
          ticker="AAPL"
          pick={
            <Pick
              label="Pay from"
              mark={<StockTile token={STOCKS[0]?.token ?? ""} size="sm" />}
              text="From AAPL"
              value="a"
              onValue={() => undefined}
              options={[
                { value: "a", label: "AAPL" },
                { value: "b", label: "Cash" },
              ]}
            />
          }
          hint="You keep about 21.2934 AAPL"
        />
        <AfterHoursConsent
          checked={consent}
          onChange={setConsent}
          warning="The US market isn't open, so this sells at the after-hours price."
          usesUpTo="This payment uses up to 0.1066 AAPL."
        />
        <Button variant="primary" size="lg" block disabled={!consent} onClick={() => setSheet(true)}>
          Continue
        </Button>
        <Button block busy>
          Continue
        </Button>
        <CopyButton text={ADDRESS} label="Copy address" />
      </div>

      <h2 className="h2">Sending, then paid</h2>
      <div className="flow stack-panels">
        <Landing landed={landed} />
        <Button onClick={() => setLanded(!landed)}>{landed ? "Send again" : "It lands"}</Button>
        <StatusSteps
          steps={[
            { label: "Signed with your quantum-safe key", state: "done" },
            { label: "Confirming on X Layer", state: "now" },
            { label: "Paid Café Mila", state: "todo" },
          ]}
        />
        <Wait text="Checking X Layer" />
        <p>
          <ConfirmedChip />
        </p>
      </div>

      <h2 className="h2">Receive code and scanner</h2>
      <div className="flow stack-panels">
        <QrCode value="https://usepouch.xyz/pay/sample" label="QR code for a sample pay link" />
        <p>
          Short form: <Address address={ADDRESS} short />
        </p>
        <ScannerFrame />
      </div>

      <h2 className="h2">Receipt</h2>
      <div className="flow">
        <Receipt
          who="Kofi"
          headline="Sent to Kofi"
          amount={
            <span className="money money-lg">
              <Shares raw={WAD / 5n} multiplierWad={WAD} ticker="AAPLx" decimals={4} />
            </span>
          }
          status={<ConfirmedChip label="Sent" />}
          rows={[
            { label: "Date", value: "Thu 10 Dec, 2:41 PM" },
            { label: "Value", value: "$45.48" },
            { label: "Pouch fee", value: "0.0010 AAPL" },
            { label: "To", value: <Address address={ADDRESS} short /> },
          ]}
        />
      </div>

      <PasskeySheet
        open={sheet}
        title="Check this payment"
        rows={[
          { label: "They receive", value: "$24.00 cash" },
          { label: "You sell", value: "up to 0.1066 AAPL" },
        ]}
        keep={{ label: "You keep about", value: "21.2934 AAPL" }}
        confirmLabel="Pay $24.00"
        onConfirm={() => setSheet(false)}
        onClose={() => setSheet(false)}
      />
    </>
  );
}
