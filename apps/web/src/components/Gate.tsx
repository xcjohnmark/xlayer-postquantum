import Link from "next/link";
import { Wait } from "./Status";

export function NoAccount() {
  return (
    <section className="empty">
      <p>You need an account first. It takes about a minute.</p>
      <Link className="btn btn-primary btn-lg" href="/welcome">
        Get started
      </Link>
    </section>
  );
}

/** Accounts can hold money before they exist, but only once the contract that will create them is final and onchain. */
export function NotLive({ checking, failed }: { checking: boolean; failed: boolean }) {
  if (checking) return <Wait text="Checking X Layer" />;
  return (
    <div className="banner banner-warning" role="status">
      <span>
        {failed
          ? "X Layer can't be reached right now. Try again in a moment."
          : "Pouch isn't live on X Layer yet, so your account can't take money. Don't send anything to it."}
      </span>
    </div>
  );
}
