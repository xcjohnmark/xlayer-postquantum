"use client";

/** Pick an amount and what pays, see what is sold and what stays, and pay. The sums are the app's own (samples.ts). */

import { type Address as Addr, formatUsd, WAD } from "@app/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { iconPasskey } from "../../icons/generated";
import { Segmented } from "../AmountEntry";
import { Button } from "../Button";
import { Keep } from "../Money";
import { bigAmount, keeps, verb } from "../OrderReview";
import { type KeyValue, KeyValues } from "../PasskeySheet";
import { Avatar } from "../Recipient";
import { SentFace } from "../SentFace";
import { ADA, CAFE, HELD, NVDA, payOrder, RATES, SELF, sendOrder, shares } from "./samples";

const DOLLARS = ["5", "24", "120"] as const;
/** In tenths of a share. */
const TENTHS = ["10", "25", "50"] as const;
const inShares = (tenths: string) => tenths.replace(/(\d)$/, ".$1").replace(/\.0$/, "");

export function Try({ give }: { give?: boolean }) {
  const [amount, setAmount] = useState<string>(give ? "25" : "24");
  const [from, setFrom] = useState<Addr>(HELD[0]?.token ?? NVDA.token);
  const [at, setAt] = useState<"choose" | "busy" | "sent" | "landed">("choose");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const payer = HELD.find((h) => h.token === from) ?? NVDA;
  const order = give ? sendOrder((BigInt(amount) * WAD) / 10n) : payOrder(BigInt(amount) * 1_000_000n, payer);
  const name = give ? ADA : CAFE;
  const go = () => {
    setAt("busy");
    timer.current = setTimeout(() => {
      setAt("sent");
      timer.current = setTimeout(() => setAt("landed"), 1_100);
    }, 800);
  };

  if (at === "sent" || at === "landed") {
    const landed = at === "landed";
    return (
      <div className="try fill">
        <SentFace
          landed={landed}
          to={<Who name={name} />}
          amount={bigAmount(order, RATES)}
          words={landed ? (give ? "Sent" : "Paid") : "Confirming on X Layer"}
          keep={keeps(order, RATES)}
        />
        <Button size="lg" block disabled={!landed} onClick={() => setAt("choose")}>
          Try another
        </Button>
      </div>
    );
  }

  const sold = order.kind === "sale" ? order.about : 0n;
  const fee = order.kind === "sale" ? formatUsd(order.sale.fee) : "";
  const rows: KeyValue[] =
    order.kind === "payment"
      ? [
          { label: "They get", value: shares(order.payment.amount, NVDA) },
          { label: "Pouch fee (0.5%)", value: shares(order.payment.fee, NVDA) },
        ]
      : [
          { label: "They get", value: bigAmount(order, RATES) },
          { label: "Pouch fee (0.5%)", value: fee },
          { label: "You sell about", value: shares(sold, payer) },
        ];
  return (
    <div className="try fill">
      <Who name={name} />
      {give ? (
        <Segmented
          label="How much NVDA"
          value={amount}
          onValue={setAmount}
          options={TENTHS.map((t) => ({ value: t, label: `${inShares(t)} NVDA` }))}
        />
      ) : (
        <>
          <Segmented
            label="Amount"
            value={amount}
            onValue={setAmount}
            options={DOLLARS.map((d) => ({ value: d, label: `$${d}` }))}
          />
          <Segmented
            label="Pay from"
            value={from}
            onValue={setFrom}
            options={HELD.map((h) => ({ value: h.token, label: h.ticker.slice(0, -1) }))}
          />
        </>
      )}
      <div className="stack-panels" aria-live="polite">
        <KeyValues rows={rows} />
        <Keep left={keeps(order, RATES)} />
      </div>
      <Button variant="primary" size="lg" block icon={iconPasskey} busy={at === "busy"} onClick={go}>
        {verb(order, SELF, RATES)}
      </Button>
    </div>
  );
}

const Who = ({ name }: { name: string }): ReactNode => (
  <p className="try-who">
    <Avatar name={name} size="md" />
    <b>{name}</b>
  </p>
);
