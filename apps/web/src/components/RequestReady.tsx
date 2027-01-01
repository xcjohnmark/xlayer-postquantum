import { formatUsd } from "@app/shared";
import { CopyButton, ShareButton } from "./CopyButton";
import { QrCode } from "./QrCode";

/** A request that is ready to be paid: its amount, its code and its link. */
export function RequestReady({ usdcRaw, note, link }: { usdcRaw: bigint | null; note: string; link: string }) {
  const ask = `${usdcRaw ? `${formatUsd(usdcRaw)} ` : ""}${note ? `for ${note}` : ""}`.trim();
  return (
    <>
      <div className="amount-big">
        <h2 className={usdcRaw ? "money money-xl" : "money money-lg"}>{usdcRaw ? formatUsd(usdcRaw) : "Any amount"}</h2>
        {note ? <p className="lead">{note}</p> : null}
      </div>
      <QrCode value={link} label="QR code for your payment request" />
      <div className="pair">
        <CopyButton text={link} label="Copy link" primary />
        <ShareButton title="Pouch" text={ask ? `Please pay me ${ask}` : "Please pay me"} url={link} label="Share" />
      </div>
    </>
  );
}
