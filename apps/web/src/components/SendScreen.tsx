"use client";

import {
  type Address as Addr,
  AMOUNT,
  type AmountInput,
  amountValue,
  CASH,
  checkAddress,
  findLookalike,
  formatShares,
  formatUnits,
  formatUsd,
  formatUsdKept,
  nameFrom,
  type PaymentRequest,
  PouchApiError,
  pouchFee,
  stockByToken,
  WAD,
  with0x,
} from "@app/shared";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import type { Hex } from "viem";
import { iconScan } from "../icons/generated";
import type { Asset } from "../lib/chain";
import { displayTicker } from "../lib/display";
import { useHidden } from "../lib/hidden";
import {
  cashFor,
  fromHash,
  type MoveScreen,
  maxFrom,
  maxFromAll,
  maxSendable,
  recipientError,
  typedRaw,
  usable,
} from "../lib/paying";
import { useAccount, useAssets, useLive, useNamed } from "../lib/queries";
import { prepareFromSeveral, preparePayment, prepareSale, waitsToTrade } from "../lib/relay";
import { forRequest, reportPaid, stillOpen } from "../lib/requests";
import { MAX_NAME, type Saved, savedPeople, savePerson } from "../lib/saved";
import { useMarket } from "../lib/useMarket";
import type { StoredAccount } from "../lib/vault";
import { AfterHoursConsent } from "./AfterHoursConsent";
import { AmountEntry, Pick } from "./AmountEntry";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { NoAccount, NotLive } from "./Gate";
import { Icon } from "./Icon";
import { Have, Mine } from "./Mine";
import { ConfirmSheet, SentView, useOrder } from "./OrderFlow";
import { Page } from "./Page";
import { Address, Avatar } from "./Recipient";
import { Wait } from "./Status";
import { CashDisc, StockTile } from "./StockTile";

const name = (a: Asset) => (a.kind === "cash" ? a.ticker : `${displayTicker(a.ticker)}${a.both ? " (wrapped)" : ""}`);
/** An amount of this asset in words people use: dollars for cash, shares for stock. */
const shown = (a: Asset, raw: bigint, decimals = 6) =>
  a.kind === "cash" ? `${formatUsd(raw)} ${a.ticker}` : `${formatShares(raw, a.multiplierWad, decimals)} ${name(a)}`;

const COPY = {
  "/pay": { from: "Pay from", empty: "There's nothing to pay with yet.", again: "Pay someone else" },
  "/send": { from: "Send from", empty: "There's nothing to send yet.", again: "Send another" },
  "/sell": { from: "Sell", empty: "You have no stock to sell yet.", again: "Sell more" },
} as const;

/** "Pay from everything" always pays in USDC: every other holding is at most one exchange away from it. */
const EVERYTHING = "everything";

interface Asked {
  id: Hex;
  request: PaymentRequest;
  /** For a business's checkout, which is kept and settled in its own place. */
  before?: () => Promise<void>;
  paid?: (txHash: Hex) => void;
}

/** One step of a payment, handed to whatever holds it: a screen, the panel beside Home, or a request's page. */
interface Part {
  title?: ReactNode;
  onBack?: () => void;
  end?: ReactNode;
  body: ReactNode;
}
type Frame = (part: Part) => ReactNode;

export function SendScreen({ path }: { path: MoveScreen }) {
  const account = useAccount();
  const live = useLive();
  const assets = useAssets(account?.address);
  const held = assets.data?.filter((a) => usable(path, a));
  if (account && live.data && held?.length) {
    return (
      <SendForm
        path={path}
        account={account}
        held={held}
        frame={(p) => (
          <Page path={path} title={p.title} onBack={p.onBack} end={p.end}>
            {p.body}
          </Page>
        )}
      />
    );
  }
  return (
    <Page path={path}>
      {account === null ? <NoAccount /> : null}
      {account && !live.data ? <NotLive checking={live.isPending} failed={!!live.error} /> : null}
      {account && live.data ? <Nothing path={path} assets={assets} /> : null}
    </Page>
  );
}

function Nothing({ path, assets }: { path: MoveScreen; assets: { isPending: boolean; error: unknown } }) {
  if (assets.isPending) return <Wait text="Loading your balance" />;
  if (assets.error) return <ErrorNote text="We can't load your balance right now. Nothing has been sent." />;
  return (
    <section className="empty">
      <p>{COPY[path].empty}</p>
      <Link className="btn btn-primary btn-lg" href="/bring">
        Add your stocks
      </Link>
    </section>
  );
}

/** Pays a checked request: the person and any set amount are fixed, and only what to pay with is left to choose. */
export function PayRequest({ account, ...asked }: { account: StoredAccount } & Asked) {
  const assets = useAssets(account.address);
  const held = assets.data?.filter((a) => usable("/pay", a));
  if (!held?.length) return <Nothing path="/pay" assets={assets} />;
  return <SendForm path="/pay" account={account} held={held} asked={asked} frame={(p) => p.body} />;
}

/** Pay, beside Home on the widest screens: who, how much and what is left, all at once. */
export function PayPanel({ account, held }: { account: StoredAccount; held: readonly Asset[] }) {
  return (
    <SendForm
      path="/pay"
      account={account}
      held={held}
      panel
      frame={(p) => (
        <section className="aside" aria-labelledby="h-pay">
          <h2 className="h2" id="h-pay">
            Pay
          </h2>
          {p.body}
        </section>
      )}
    />
  );
}

/** Someone to choose. The address is always there, because names can look alike. */
const Person = ({ name, address, onPick }: Saved & { onPick: (to: string, name?: string) => void }) => (
  <button type="button" className="row" onClick={() => onPick(address, name)}>
    <Avatar name={name} />
    <span className="row-main">
      <b>{name}</b>
      <small>
        <Address address={address} short />
      </small>
    </span>
  </button>
);

/** Who to pay: someone saved, a Pouch name, or an address. Warns when it only looks like someone saved (product.md §10.5.3). */
export function People({
  people,
  text,
  onText,
  self,
  onPick,
  list,
}: {
  people: readonly Saved[];
  text: string;
  onText: (text: string) => void;
  self: string;
  /** Someone was chosen. `name` is their Pouch name, when that is how they were found. */
  onPick: (to: string, name?: string) => void;
  /** Shows everyone saved, to choose from. */
  list: boolean;
}) {
  const checked = checkAddress(text);
  const q = text.trim().toLowerCase();
  const found = people.filter((p) => !q || p.name.toLowerCase().includes(q) || p.address.startsWith(with0x(q)));
  const known = checked.ok && people.some((p) => p.address === checked.address);
  const twin = checked.ok
    ? findLookalike(
        checked.address,
        people.map((p) => p.address),
      )
    : undefined;
  const mimics = known ? undefined : people.find((p) => p.address === twin);
  // "@ada" asks for that Pouch name. Without the "@", only when nobody saved matches.
  const asked = q.startsWith("@") || !found.length ? nameFrom(q) : null;
  const named = useNamed(asked);
  const missing =
    asked && named.data === null
      ? `Nobody has the name @${asked}.`
      : named.error instanceof PouchApiError
        ? named.error.message
        : undefined;
  // A name being typed isn't a bad address yet.
  const neither = !asked && !found.length && q.length > 2;
  // "xko" can also be how the name of someone saved starts.
  const address = with0x(q).startsWith("0x") && !found.some((p) => p.name.toLowerCase().includes(q));
  const error = address || neither ? recipientError(text.trim(), self) : asked ? missing : undefined;
  return (
    <>
      <Field
        label="Name or address"
        placeholder="@name or 0x…"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={text}
        onChange={(e) => onText(e.target.value)}
        error={error}
      />
      {mimics ? (
        <ErrorNote
          text={`Stop and check. This address starts and ends like ${mimics.name}'s, but it's a different one. Thieves make addresses like this.`}
        />
      ) : null}
      {asked && named.isFetching ? <p className="hint">Looking for @{asked}…</p> : null}
      {asked && named.data ? (
        named.data === self ? (
          <p className="hint">@{asked} is your own account.</p>
        ) : (
          <section className="card" aria-label="Found">
            <Person name={`@${asked}`} address={named.data} onPick={onPick} />
          </section>
        )
      ) : null}
      {list && found.length ? (
        <section className="card" aria-label="People you saved">
          {found.map((p) => (
            <Person key={p.address} {...p} onPick={(address) => onPick(address)} />
          ))}
        </section>
      ) : null}
    </>
  );
}

/** Offered once a payment is confirmed, so the next one needs no copying. */
function SaveThem({ address, known = "" }: { address: Addr; known?: string | undefined }) {
  const [name, setName] = useState(known);
  const [people, setPeople] = useState(savedPeople);
  if (people.some((p) => p.address === address)) return null;
  return (
    <form
      className="stack-panels"
      onSubmit={(e) => {
        e.preventDefault();
        savePerson(address, name);
        setPeople(savedPeople());
      }}
    >
      <Field
        label="Save them for next time"
        placeholder="Their name"
        value={name}
        maxLength={MAX_NAME}
        autoComplete="off"
        onChange={(e) => setName(e.target.value)}
      />
      {name.trim() ? (
        <Button type="submit" block>
          Save
        </Button>
      ) : null}
    </form>
  );
}

/** Why this can't be sold now, or null: dollars never wait, and most stocks do on weekends (technical.md §11.6). */
const waitsFor = (a: Asset): string | null => {
  const stock = a.stock && stockByToken(a.stock);
  return stock ? waitsToTrade(stock) : null;
};
export const startWith = (path: MoveScreen, held: readonly Asset[]): Asset | undefined =>
  (path === "/send" ? undefined : held.find((a) => !waitsFor(a))) ?? held[0];

function SendForm({
  path,
  account,
  held,
  asked,
  panel,
  frame,
}: {
  path: MoveScreen;
  account: StoredAccount;
  held: readonly Asset[];
  asked?: Asked;
  /** Everything at once, typed instead of tapped. */
  panel?: boolean;
  frame: Frame;
}) {
  const flow = useOrder(
    account,
    held,
    asked && {
      before: asked.before ?? (() => stillOpen(asked.id)),
      paid: asked.paid ?? ((tx) => void reportPaid(asked.id, tx)),
    },
  );
  const fixed = asked?.request.amountType === AMOUNT.fixedUsd ? asked.request.usdMicros : undefined;
  // Starts on something that can be spent now: on a weekend that is dollars.
  const [token, setToken] = useState<string>(() => startWith(path, held)?.token as Addr);
  const everything = path === "/pay" && held.length > 1 && token === EVERYTHING;
  const asset = held.find((a) => a.token === token) ?? (held[0] as Asset);
  const [people, setPeople] = useState<Saved[]>([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again after a payment, when someone may have been saved
  useEffect(() => setPeople(savedPeople()), [flow.sent]);
  const [to, setTo] = useState<string>(asked?.request.recipient ?? "");
  /** Who was found by their Pouch name. Only the address is ever signed. */
  const [named, setNamed] = useState<Saved>();
  /** Whether the person is settled, and the amount comes next. */
  const [chosen, setChosen] = useState(false);
  const unitFor = (a: Asset) => (a.kind === "cash" || path !== "/send" ? "usd" : "shares");
  const [amount, setAmount] = useState<AmountInput>({
    unit: unitFor(asset),
    text: fixed === undefined ? "" : formatUnits(fixed, 6),
  });
  useEffect(() => {
    if (asked || panel) return;
    const scanned = fromHash(window.location.hash);
    const from = new URLSearchParams(window.location.hash.slice(1)).get("from");
    if (from) setToken(from);
    if (scanned.to && path !== "/sell") {
      setTo(scanned.to);
      setChosen(true);
    }
    if (scanned.amount && path === "/pay") setAmount({ unit: "usd", text: scanned.amount });
  }, [asked, panel, path]);
  const [consent, setConsent] = useState(false);
  const market = useMarket();
  const hidden = useHidden();

  const recipient = checkAddress(to.trim());
  const toError = recipientError(to.trim(), account.address);
  const sources = everything ? held.filter((a) => !waitsFor(a)) : [asset];
  const selling = path !== "/send" && sources.some((a) => a.kind === "stock");
  const raw = selling || everything ? amountValue(amount).value : typedRaw(amount, asset);
  const max = everything ? maxFromAll(sources) : selling ? maxFrom(asset) : maxSendable(asset.raw);
  const available = selling || everything ? formatUsd(max) : shown(asset, max);
  const afterHours = selling && market?.state !== "open";
  const target = path === "/sell" ? account.address : recipient.ok && !toError ? recipient.address : undefined;
  const over = raw > max;
  /** Why nothing can be sold for this now. A stock sent as it is never waits. */
  const waits = path === "/send" || (everything && sources.length) ? null : waitsFor(asset);
  const ready = !!target && raw > 0n && !over && !waits && (!afterHours || consent);
  const person = people.find((p) => p.address === target) ?? (named?.address === target ? named : undefined);

  /** What stays, near enough to decide by. The sheet that follows works it out from the exact instruction. */
  const keep = useMemo(() => {
    if (everything || raw === 0n || over) return undefined;
    const cost = raw + pouchFee(raw);
    if (!selling) {
      const left = asset.raw > cost ? asset.raw - cost : 0n;
      return asset.kind === "cash" ? `${formatUsdKept(left)} ${asset.ticker}` : shown(asset, left, 4);
    }
    if (!asset.shareE8) return undefined;
    const has = (asset.raw * asset.multiplierWad) / WAD;
    const sold = (cost * 10n ** 20n) / asset.shareE8;
    return `${formatShares(has > sold ? has - sold : 0n, WAD, 4)} ${displayTicker(asset.ticker)}`;
  }, [everything, raw, over, selling, asset]);

  const makeOrder = () => {
    const [self, who] = [account.address, target as Addr];
    if (everything) return prepareFromSeveral(self, held, CASH.usdc, who, raw);
    if (!selling) return preparePayment(self, asset.token, who, raw);
    // The wrapped form goes straight to its pool; the plain form is wrapped on the way.
    return asset.note === "wrapped"
      ? prepareSale(self, asset.token, asset.raw, who, raw)
      : prepareFromSeveral(self, [asset], cashFor(asset), who, raw);
  };
  const openReview = () =>
    flow.prepare(async () => {
      const order = await makeOrder();
      return asked ? forRequest(order, asked.id, asked.request, account.address) : order;
    });
  const startAgain = () => {
    flow.setSent(undefined);
    setTo("");
    setChosen(false);
    setAmount({ unit: amount.unit, text: "" });
    setConsent(false);
  };

  const { sent } = flow;
  if (sent) {
    const paid = target && target !== account.address && sent.state === "paid";
    return frame({
      ...(asked ? {} : { title: path === "/sell" ? "Sell" : path === "/send" ? "Send" : "Pay" }),
      body: (
        <SentView
          flow={flow}
          name={person?.name}
          again={COPY[path].again}
          {...(asked ? {} : { onAgain: startAgain })}
          {...(panel ? { onDone: startAgain } : {})}
        >
          {paid ? <SaveThem address={target} known={person?.name} /> : null}
        </SentView>
      ),
    });
  }

  const needsPerson = path !== "/sell" && !asked;
  const who = (list: boolean) => (
    <People
      people={people}
      text={person && panel ? person.name : to}
      onText={(t) => {
        const named = people.find((p) => p.name.toLowerCase() === t.trim().toLowerCase());
        setTo(named ? named.address : t);
      }}
      self={account.address}
      onPick={(address, name) => {
        setNamed(name ? { address: address as Addr, name } : undefined);
        setTo(address);
        setChosen(true);
      }}
      list={list}
    />
  );
  if (needsPerson && !chosen && !panel) {
    return frame({
      end: (
        <Link className="btn btn-icon" href="/scan" aria-label="Scan a code">
          <Icon icon={iconScan} />
        </Link>
      ),
      body: (
        <form
          className="fill"
          onSubmit={(e) => {
            e.preventDefault();
            if (target) setChosen(true);
          }}
        >
          {who(true)}
          <div className="grow" />
          <Button type="submit" variant="primary" size="lg" block disabled={!target}>
            Continue
          </Button>
        </form>
      ),
    });
  }

  const options = [
    ...held.map((a) => ({ value: a.token as string, label: hidden ? name(a) : shown(a, a.raw, 4) })),
    ...(path === "/pay" && held.length > 1 ? [{ value: EVERYTHING, label: "Everything I have, cash first" }] : []),
  ];
  const pick = (
    <Pick
      label={COPY[path].from}
      mark={
        everything ? null : asset.kind === "cash" ? <CashDisc size="sm" /> : <StockTile token={asset.token} size="sm" />
      }
      text={everything ? "From everything" : `From ${name(asset)}`}
      value={everything ? EVERYTHING : asset.token}
      options={options}
      onValue={(value) => {
        const next = held.find((a) => a.token === value);
        setToken(value);
        const unit = next ? unitFor(next) : "usd";
        if (fixed === undefined && unit !== amount.unit) setAmount({ unit, text: "" });
        setConsent(false);
      }}
    />
  );
  const hint = (
    <Have>
      {over ? (
        <>
          You can {path === "/sell" ? "get" : "spend"} up to <Mine>{available}</Mine>
        </>
      ) : keep ? (
        <>
          You keep about <Mine>{keep}</Mine>
        </>
      ) : (
        <>
          <Mine>{available}</Mine> available
        </>
      )}
    </Have>
  );
  const body = (
    <div className={panel ? "stack-panels" : "fill"}>
      {panel ? who(false) : null}
      {panel && people.length && !target ? (
        <div className="people">
          {people.slice(0, 4).map((p) => (
            <button key={p.address} type="button" className="chip" onClick={() => setTo(p.address)}>
              {p.name}
            </button>
          ))}
        </div>
      ) : null}
      {fixed === undefined ? (
        <AmountEntry
          takesFocus={chosen && !panel}
          input={amount}
          onInput={setAmount}
          ticker={displayTicker(asset.ticker)}
          over={over}
          pick={pick}
          hint={hint}
        />
      ) : (
        <div className="amount-big" data-over={over ? "" : undefined}>
          {pick}
          <p className="hint muted">{hint}</p>
        </div>
      )}
      {waits ? <ErrorNote text={waits} /> : null}
      {afterHours && !waits ? (
        <AfterHoursConsent
          checked={consent}
          onChange={setConsent}
          warning="The US market isn't open, so this sells at the after-hours price."
          usesUpTo="You'll see the exact limit before you sign."
        />
      ) : null}
      {flow.error && !flow.review ? <ErrorNote text={flow.error} /> : null}
      <Button variant="primary" size="lg" block disabled={!ready} busy={flow.busy && !flow.review} onClick={openReview}>
        {fixed === undefined ? "Continue" : `Pay ${formatUsd(fixed)}`}
      </Button>
      <ConfirmSheet flow={flow} title={path === "/sell" ? "Check this sale" : "Check this payment"} />
    </div>
  );
  if (!needsPerson) return frame({ body });
  return frame({
    title: (
      <>
        <Avatar name={person?.name} size="md" />
        {person ? person.name : target ? <Address address={target} short /> : null}
      </>
    ),
    onBack: () => setChosen(false),
    body,
  });
}
