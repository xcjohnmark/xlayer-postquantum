import type { checkoutStatus } from "@app/shared";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { ErrorNote } from "./ErrorNote";
import { Landing } from "./Landing";
import { QrCode } from "./QrCode";
import { Wait } from "./Status";

/** The counter screen (product.md §7.5): an amount and a code for the customer, then lime once it is paid. */
export function Till({
  amount,
  status,
  link,
  txHash,
  failed,
  onDone,
}: {
  amount: string;
  status: ReturnType<typeof checkoutStatus>;
  link: string;
  txHash?: string | undefined;
  /** The payment couldn't be looked up just now. */
  failed?: boolean;
  onDone: () => void;
}) {
  return (
    <section className="card card-pad till" aria-label="Payment" data-paid={status === "paid" ? "" : undefined}>
      {status === "paid" ? <Landing landed /> : null}
      <h2 className="money money-xl">{amount}</h2>
      {status === "open" ? (
        <Wait text="Waiting for payment" />
      ) : (
        <p className="lead" role="status">
          {status === "paid" ? "Paid" : "Ran out of time"}
        </p>
      )}
      {status === "open" ? (
        <>
          <QrCode value={link} label="QR code for the customer to pay" />
          <CopyButton text={link} label="Copy link" />
        </>
      ) : null}
      {status === "paid" && txHash ? (
        <a
          className="btn btn-block"
          href={`https://www.oklink.com/xlayer/tx/${txHash}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View on OKLink
        </a>
      ) : null}
      {failed ? <ErrorNote text="We can't check this payment right now. Keep this open: we'll keep trying." /> : null}
      <Button variant={status === "open" ? "ghost" : "primary"} block onClick={onDone}>
        {status === "open" ? "Close" : "New payment"}
      </Button>
    </section>
  );
}
