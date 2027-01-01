"use client";

/**
 * Brings stocks in from OKX Wallet, once (product.md §5.3, technical.md §10.12). It never loads the vault or the signing
 * code: a flaw in how it talks to a wallet can't reach this account's key, and a build test keeps it that way.
 */

import { type Address as Addr, formatShares, formatUsd, WAD } from "@app/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { getAddress } from "viem";
import { addressHere } from "../lib/accountHere";
import { bringPath, codeFor, type Destination, LINK_LIFE, nowSeconds, openInOkx, readLink } from "../lib/bringLink";
import type { Asset } from "../lib/chain";
import { useLive } from "../lib/chainQueries";
import { displayTicker } from "../lib/display";
import { BringError, connect, feeFor, findOkx, letGo, move, onChange, stocksIn, type Wallet } from "../lib/okx";
import { Arrivals } from "./Arrivals";
import { ConnectArt, type Mark, StockMoves, StockPicks } from "./BringParts";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { NotLive } from "./Gate";
import { Landing } from "./Landing";
import { OkxMark } from "./Logo";
import { Money } from "./Money";
import { Address } from "./Recipient";
import { SetupStep } from "./SetupStep";

/** Where the stocks will go: this browser's own account, or the one a link from the person's Pouch names. */
type Start =
  { from: "here"; to: Addr } | { from: "link"; link: Destination } | { from: "nowhere"; why: "none" | "bad" | "late" };

function useStart(): Start | undefined {
  const [start, setStart] = useState<Start>();
  useEffect(() => {
    const read = () => {
      const link = readLink(window.location.hash, nowSeconds());
      const to = addressHere();
      if (link.ok) setStart({ from: "link", link: link.destination });
      else if (link.why === "none" && to) setStart({ from: "here", to });
      else setStart({ from: "nowhere", why: link.why });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return start;
}

export function BringScreen() {
  const start = useStart();
  const live = useLive();
  const [typed, setTyped] = useState(false);
  if (!start) return <div aria-busy="true" />;
  if (start.from === "nowhere") return <Lost why={start.why} />;
  if (!live.data) {
    return (
      <SetupStep title="Bring your stocks">
        <NotLive checking={live.isPending} failed={!!live.error} />
      </SetupStep>
    );
  }
  if (start.from === "here") return <Bring key={start.to} to={start.to} here />;
  if (!typed) return <TypeCode link={start.link} onRight={() => setTyped(true)} />;
  return <Bring key={start.link.to} to={start.link.to} />;
}

const LOST = {
  none: ["Start from your Pouch", "Open this page from the Pouch you already have: tap Add, then Bring your stocks."],
  late: ["This link has run out", "Go back to your Pouch and tap Bring your stocks again. Nothing was moved."],
  bad: ["This link isn't right", "It doesn't name a Pouch account. Close this page and start from your own Pouch."],
} as const;

function Lost({ why }: { why: keyof typeof LOST }) {
  return (
    <SetupStep
      title={LOST[why][0]}
      detail={LOST[why][1]}
      foot={
        why === "none" ? (
          <Link className="btn btn-primary btn-lg btn-block" href="/welcome">
            Create an account
          </Link>
        ) : null
      }
    />
  );
}

/*//////////////////////////////////////////////////////////////
                          INSIDE OKX WALLET
//////////////////////////////////////////////////////////////*/

const TRIES = 3;

/** The code ties this page to the Pouch the person is holding: a link to another account has another code. */
function TypeCode({ link, onRight }: { link: Destination; onRight: () => void }) {
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(0);
  const type = (text: string) => {
    const next = text.replace(/\D/g, "").slice(0, 4);
    setCode(next);
    if (next.length < 4) return;
    // The link may have run out while this page was open.
    if (next === codeFor(link) && link.until > nowSeconds()) onRight();
    else {
      setWrong((n) => n + 1);
      setCode("");
    }
  };
  return (
    <SetupStep title="Your stocks go to this Pouch account">
      <p className="card card-pad">
        <Address address={link.to} />
      </p>
      {wrong < TRIES ? (
        <label className="code-entry">
          <b>Type the code from your Pouch</b>
          <span className="digits">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} data-next={i === code.length ? "" : undefined}>
                {code[i]}
              </span>
            ))}
            <input
              inputMode="numeric"
              autoComplete="off"
              aria-label="Code"
              aria-invalid={wrong > 0}
              value={code}
              onChange={(e) => type(e.target.value)}
            />
          </span>
        </label>
      ) : null}
      {wrong ? (
        <div className="banner banner-danger" role="alert">
          <span>
            {wrong < TRIES
              ? "That isn't the code for this account. Check the code and the address in your own Pouch."
              : "That isn't the code for this account. Close this page, and start again from your own Pouch."}
          </span>
        </div>
      ) : null}
      <p className="muted small">Did someone send you this page? Close it. Only start from your own Pouch.</p>
    </SetupStep>
  );
}

/*//////////////////////////////////////////////////////////////
                         CONNECT, PICK, MOVE
//////////////////////////////////////////////////////////////*/

type At =
  | { at: "connect" }
  | { at: "phone" }
  | { at: "nowallet" }
  | { at: "nothing"; wallet: Wallet }
  | { at: "pick"; wallet: Wallet; from: Addr; found: Asset[] }
  | { at: "okb"; wallet: Wallet; from: Addr; found: Asset[]; need: bigint; has: bigint }
  | { at: "moving"; wallet: Wallet; from: Addr; list: Asset[]; marks: Mark[] }
  | { at: "arrived"; list: Asset[]; gone: boolean };

const WORDS: Record<BringError["code"], string> = {
  REFUSED: "You said no in OKX Wallet. What arrived is in your Pouch, and the rest hasn't moved.",
  CHANGED: "OKX Wallet changed account or network, so this stopped. Connect again to see what it holds now.",
  BLOCKED: "X Layer would refuse this move, so nothing was asked. The stock's issuer may have paused it.",
  FAILED: "X Layer refused this move. The stock is still in OKX Wallet.",
  UNSURE: "We couldn't confirm this move yet. Check it in OKX Wallet before you try again.",
  WALLET: "OKX Wallet didn't answer as expected. Open it and try again.",
};
const wordsFor = (e: unknown) =>
  e instanceof BringError ? WORDS[e.code] : "OKX Wallet or X Layer didn't answer. Try again in a moment.";

const keyOf = (a: Asset) => a.token;
const worth = (list: readonly Asset[]) =>
  list.every((a) => a.valueUsdcRaw !== null) ? list.reduce((n, a) => n + (a.valueUsdcRaw ?? 0n), 0n) : null;
/** OKB with six places: the need rounds up and what there is rounds down. */
const okb = (raw: bigint, up?: boolean) => `${formatShares(up ? raw + 10n ** 12n - 1n : raw, WAD, 6)} OKB`;

function Bring({ to, here }: { to: Addr; here?: boolean }) {
  const router = useRouter();
  const [now, setNow] = useState<At>({ at: "connect" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const wallet = "wallet" in now ? now.wallet : undefined;

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (e) {
      setError(wordsFor(e));
    }
    setBusy(false);
  };

  const look = async (w: Wallet) => {
    const from = await connect(w);
    const found = from === to ? [] : await stocksIn(from);
    setNow(found.length ? { at: "pick", wallet: w, from, found } : { at: "nothing", wallet: w });
  };
  const begin = () =>
    attempt(async () => {
      const w = await findOkx();
      if (w) await look(w);
      else setNow({ at: here && matchMedia("(pointer: coarse)").matches ? "phone" : "nowallet" });
    });

  // A list read from one account is never used for another. While it works, every move checks for itself.
  const watched = !busy && now.at !== "moving" ? wallet : undefined;
  useEffect(() => {
    if (!watched) return;
    return onChange(watched, () => {
      setNow({ at: "connect" });
      setError(WORDS.CHANGED);
    });
  }, [watched]);

  const go = (w: Wallet, from: Addr, found: Asset[]) =>
    attempt(async () => {
      const list = found.filter((a) => !off.has(keyOf(a)));
      const fee = await feeFor(from, to, list);
      if (fee.has < fee.need) {
        setNow({ at: "okb", wallet: w, from, found, ...fee });
        return;
      }
      const marks: Mark[] = list.map(() => "todo");
      const mark = (i: number, m: Mark) => {
        marks[i] = m;
        setNow({ at: "moving", wallet: w, from, list, marks: [...marks] });
      };
      try {
        for (const [i, a] of list.entries()) {
          mark(i, "ask");
          await move(w, from, to, a, () => mark(i, "moving"));
          mark(i, "done");
        }
      } catch (e) {
        // Whatever stopped it, the next list is what the wallet really holds now.
        if (e instanceof BringError && e.code === "CHANGED") setNow({ at: "connect" });
        else await look(w).catch(() => setNow({ at: "connect" }));
        setError(wordsFor(e));
        return;
      }
      setNow({ at: "arrived", list, gone: await letGo(w) });
    });

  const instead = here ? (
    <Link className="btn btn-ghost btn-block" href="/add-money">
      Use my address instead
    </Link>
  ) : (
    <CopyButton text={getAddress(to)} label="Copy my address instead" />
  );
  const note = error ? (
    <div className="banner banner-warning" role="alert">
      <span>{error}</span>
    </div>
  ) : null;
  const back = here && now.at === "connect" ? () => router.push("/home") : () => setNow({ at: "connect" });
  const yours = (
    <p className="muted small center">
      To <Address address={to} short />, your Pouch account
    </p>
  );

  if (now.at === "connect") {
    return (
      <SetupStep
        back={here ? back : undefined}
        title="Connect OKX Wallet once"
        detail="Tick the stocks you want in Pouch. Nothing stays connected."
        foot={
          <>
            {note}
            <Button variant="primary" size="lg" block busy={busy} onClick={() => void begin()}>
              Connect
            </Button>
            {instead}
          </>
        }
      >
        <ConnectArt />
      </SetupStep>
    );
  }
  if (now.at === "phone") return <CarryOn to={to} back={back} instead={instead} />;
  if (now.at === "nowallet") {
    return (
      <SetupStep
        back={back}
        title="OKX Wallet isn't in this browser"
        detail={
          here
            ? "Add its extension here, then try again. Or send your stocks to your address from any wallet."
            : "Open this page from your Pouch again, inside the OKX Wallet app."
        }
        foot={
          <>
            <Button variant="primary" size="lg" block busy={busy} onClick={() => void begin()}>
              Try again
            </Button>
            {here ? (
              <a
                className="btn btn-lg btn-block"
                href="https://web3.okx.com/download"
                target="_blank"
                rel="noopener noreferrer"
              >
                Get OKX Wallet
              </a>
            ) : null}
            {instead}
          </>
        }
      >
        <Mid>
          <OkxMark size="lg" />
        </Mid>
      </SetupStep>
    );
  }
  if (now.at === "nothing") {
    return (
      <SetupStep
        back={back}
        title="No stocks found on X Layer"
        detail="This wallet's stocks may be on another network. Pouch takes xStocks on X Layer only."
        foot={
          <>
            {note}
            <Button
              variant="primary"
              size="lg"
              block
              busy={busy}
              onClick={() =>
                void attempt(async () => {
                  // Letting go first is what makes OKX Wallet offer its other accounts.
                  await letGo(now.wallet);
                  await look(now.wallet);
                })
              }
            >
              Choose another account
            </Button>
            {instead}
          </>
        }
      >
        <Mid>
          <OkxMark size="lg" />
        </Mid>
      </SetupStep>
    );
  }
  if (now.at === "okb") {
    const { wallet: w, from, found, need, has } = now;
    return (
      <SetupStep
        back={() => setNow({ at: "pick", wallet: w, from, found })}
        title="Add a little OKB first"
        detail="X Layer takes its network fee in OKB, from the wallet that sends. Nothing has moved."
        foot={
          <>
            {note}
            <Button variant="primary" size="lg" block busy={busy} onClick={() => void go(w, from, found)}>
              Check again
            </Button>
            {instead}
          </>
        }
      >
        <dl className="card card-pad kv">
          <div>
            <dt>In OKX Wallet</dt>
            <dd>{okb(has)}</dd>
          </div>
          <div>
            <dt>Needed, at most</dt>
            <dd>{okb(need, true)}</dd>
          </div>
        </dl>
      </SetupStep>
    );
  }
  if (now.at === "pick") {
    const { wallet: w, from, found } = now;
    const picked = found.filter((a) => !off.has(keyOf(a)));
    const total = worth(picked);
    const flip = (a: Asset) =>
      setOff((was) => {
        const next = new Set(was);
        if (!next.delete(keyOf(a))) next.add(keyOf(a));
        return next;
      });
    return (
      <SetupStep
        back={back}
        title="Choose what to move"
        detail={
          <>
            Found in OKX Wallet, <Address address={from} short />
          </>
        }
        foot={
          <>
            {note}
            <p className="muted small center">Anyone can see transfers on X Layer.</p>
            {yours}
            <Button
              variant="primary"
              size="lg"
              block
              busy={busy}
              disabled={!picked.length}
              onClick={() => void go(w, from, found)}
            >
              Move {total !== null && picked.length ? formatUsd(total) : `${picked.length} of ${found.length}`}
            </Button>
          </>
        }
      >
        <StockPicks found={found} off={off} onFlip={flip} />
      </SetupStep>
    );
  }
  if (now.at === "moving") {
    const { list, marks } = now;
    const i = marks.findIndex((m) => m !== "done");
    const a = list[Math.max(0, i)];
    const count = list.length > 1 ? `${Math.max(0, i) + 1} of ${list.length}: ` : "";
    return (
      <SetupStep
        title="Confirm in OKX Wallet"
        detail={
          <span role="status">
            {count}
            {marks[i] === "moving" ? `${displayTicker(a?.ticker ?? "")} is on its way` : displayTicker(a?.ticker ?? "")}
          </span>
        }
        foot={
          <>
            <p className="muted small center">Each stock is its own move. Say no to any of them to stop.</p>
            {yours}
          </>
        }
      >
        <StockMoves list={list} marks={marks} />
      </SetupStep>
    );
  }
  const total = worth(now.list);
  return (
    <div className="setup">
      <div className="landed-in">
        <Landing landed />
        <h1 className="h2">In your Pouch</h1>
        {total === null ? null : <Money usdcRaw={total} size="xl" />}
        <p className="muted center">
          {now.list.map((a) => `${formatShares(a.raw, a.multiplierWad, 4)} ${displayTicker(a.ticker)}`).join(", ")}
        </p>
      </div>
      <div className="stack-panels">
        <p className="muted small center">
          {now.gone
            ? "OKX Wallet is disconnected."
            : "To finish, open OKX Wallet's connected sites and remove Pouch there."}
        </p>
        {here ? (
          <Link className="btn btn-primary btn-lg btn-block" href="/home">
            Go to Home
          </Link>
        ) : (
          <p className="strong center">Close this page and go back to your Pouch.</p>
        )}
      </div>
    </div>
  );
}

const Mid = ({ children }: { children: ReactNode }) => <div className="join">{children}</div>;

/** On a phone the move happens inside OKX Wallet's own browser. This one shows the code, and what arrives. */
function CarryOn({ to, back, instead }: { to: Addr; back: () => void; instead: ReactNode }) {
  const [link, setLink] = useState<Destination>(() => ({ to, until: nowSeconds() + LINK_LIFE }));
  useEffect(() => {
    const t = setTimeout(() => setLink({ to, until: nowSeconds() + LINK_LIFE }), (link.until - nowSeconds()) * 1_000);
    return () => clearTimeout(t);
  }, [link, to]);
  const code = codeFor(link);
  return (
    <SetupStep
      back={back}
      title="Carry on in OKX Wallet"
      detail="It opens a Pouch page there and asks for this code."
      foot={
        <>
          <a
            className="btn btn-primary btn-lg btn-block"
            href={openInOkx(`${window.location.origin}${bringPath(link)}`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open OKX Wallet
          </a>
          {instead}
        </>
      }
    >
      <div className="digits" role="img" aria-label={`Your code is ${[...code].join(" ")}`}>
        {[...code].map((d, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: four places that never move
          <span key={i}>{d}</span>
        ))}
      </div>
      <p className="muted small center">
        Check the address there is yours: <Address address={to} />
      </p>
      <Arrivals address={to} />
    </SetupStep>
  );
}
