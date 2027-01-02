"use client";

/** The app's own screens, on sample money, for the phones on the website. Each leads to the next as the app would. */

import { type AmountInput, amountValue, formatUsd, stockByToken, WAD } from "@app/shared";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RangeKey } from "../../lib/chartWords";
import type { Order } from "../../lib/order";
import { ActivityRow, byDay } from "../ActivityList";
import { AmountEntry, Pick } from "../AmountEntry";
import { ConnectArt, type Mark, StockMoves, StockPicks } from "../BringParts";
import { Button } from "../Button";
import { StockRow } from "../HoldingsScreen";
import { HomeView } from "../HomeView";
import { KeyArt } from "../KeyArt";
import { Landing } from "../Landing";
import { Money } from "../Money";
import { Tabs } from "../Nav";
import { bigAmount, keeps, reviewRows, verb } from "../OrderReview";
import { Page } from "../Page";
import { PasskeyConfirm } from "../PasskeySheet";
import { Address, Avatar } from "../Recipient";
import { RequestReady } from "../RequestReady";
import { SentFace } from "../SentFace";
import { SetupStep } from "../SetupStep";
import { StockDoors } from "../StockDoors";
import { StockTile } from "../StockTile";
import { StockView } from "../StockView";
import { Till } from "../Till";
import {
  AAPL,
  ADA,
  CAFE,
  CAFE_ADDRESS,
  coffee,
  HELD,
  HOME,
  IN_OKX,
  lately,
  NVDA,
  nameOf,
  payOrder,
  RATES,
  SELF,
  sampleHistory,
  sendOrder,
  shares,
} from "./samples";

type At =
  | "home"
  | "stocks"
  | "stock"
  | "activity"
  | "amount"
  | "send"
  | "sent"
  | "request"
  | "till"
  | "passkey"
  | "where"
  | "connect"
  | "pick"
  | "moving"
  | "arrived";
export type Start = At | "check";

/** Runs things later, and never after the screen has gone. */
function useLater() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => {
      for (const t of all) clearTimeout(t);
      all.clear();
    };
  }, []);
  return useCallback((ms: number, work: () => void) => {
    timers.current.add(setTimeout(work, ms));
  }, []);
}

/** The page is built ahead, so what depends on the time waits until someone is looking. */
function useNow() {
  const [now, setNow] = useState<number>();
  useEffect(() => setNow(Math.floor(Date.now() / 1_000)), []); // r1-ok: a time
  return now;
}

const LINKS: Record<string, At> = {
  "/home": "home",
  "/holdings": "stocks",
  "/activity": "activity",
  "/pay": "amount",
  "/send": "send",
  "/bring": "connect",
  "/add-money": "where",
};
/** The three places that keep the tabs under them. */
const TAB: Partial<Record<At, string>> = { home: "home", stocks: "holdings", activity: "activity" };
/** The most one payment can be for now. */
const MOST = 250_000_000n;

export function Screens({ start }: { start: Start }) {
  const later = useLater();
  const [at, setAt] = useState<At>(start === "check" ? "amount" : start);
  const [stock, setStock] = useState<string>(AAPL.token);
  const [order, setOrder] = useState<Order | undefined>(() => (start === "check" ? payOrder(24_000_000n) : undefined));
  const [sheet, setSheet] = useState(start === "check");
  const [busy, setBusy] = useState(false);
  const [landed, setLanded] = useState(false);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [marks, setMarks] = useState<Mark[]>([]);

  const wait = (ms: number, then: () => void) => {
    setBusy(true);
    later(ms, () => {
      setBusy(false);
      then();
    });
  };
  const home = () => setAt("home");
  const pay = () =>
    wait(900, () => {
      setSheet(false);
      setLanded(false);
      setAt("sent");
      later(1_300, () => setLanded(true));
    });
  const review = (o: Order) => {
    setOrder(o);
    setSheet(true);
  };
  const list = IN_OKX.filter((a) => !off.has(a.token));
  const move = (i: number) => {
    setAt("moving");
    setMarks(list.map((_, n) => (n < i ? "done" : n === i ? "ask" : "todo")));
    if (i === list.length) return later(500, () => setAt("arrived"));
    later(700, () => setMarks(list.map((_, n) => (n < i ? "done" : n === i ? "moving" : "todo"))));
    later(1_300, () => move(i + 1));
  };
  const person = order?.kind === "payment" ? ADA : CAFE;

  const screen = (): ReactNode => {
    if (at === "home") return <Home onAdd={() => setAt("where")} />;
    if (at === "stocks") return <Stocks />;
    if (at === "stock") return <Stock token={stock} />;
    if (at === "activity") return <Activity />;
    if (at === "amount") return <Amount typed={start === "check" ? "24" : ""} onBack={home} onReview={review} />;
    if (at === "send") return <Send typed={start === "send" ? "2.5" : ""} onBack={home} onReview={review} />;
    if (at === "sent" && order) {
      const to = order.kind === "payment" ? order.payment.to : CAFE_ADDRESS;
      return (
        <Page path="/pay" title={verb(order, SELF, RATES).split(" ")[0]} onBack={home}>
          <div className="fill sent">
            <SentFace
              landed={landed}
              to={
                <p className="who">
                  <b>{person}</b> <Address address={to} short />
                </p>
              }
              amount={bigAmount(order, RATES)}
              words={landed ? (person === ADA ? "Sent" : "Paid") : "Confirming on X Layer"}
              keep={keeps(order, RATES)}
            />
            <div className="pair">
              <Button variant={landed ? "primary" : undefined} size="lg" onClick={home}>
                {landed ? "Done" : "Close"}
              </Button>
            </div>
          </div>
        </Page>
      );
    }
    if (at === "request") {
      return (
        <Page path="/request" onBack={home}>
          <RequestReady usdcRaw={120_000_000n} note="Saturday dinner" link="https://usepouch.xyz" />
        </Page>
      );
    }
    if (at === "till") return <Counter later={later} onBack={home} />;
    return <div className="bare">{setup()}</div>;
  };

  const setup = () => {
    const back = () => setAt("where");
    if (at === "passkey") {
      return (
        <SetupStep
          step={2}
          title="Lock it with your face or fingerprint"
          detail="Only you can move your money: every payment needs your quantum-safe key."
          foot={
            <Button variant="primary" size="lg" block busy={busy} onClick={() => wait(1_400, () => setAt("where"))}>
              Create passkey
            </Button>
          }
        >
          <KeyArt reading={busy} />
        </SetupStep>
      );
    }
    if (at === "connect") {
      return (
        <SetupStep
          back={back}
          title="Connect OKX Wallet once"
          detail="Tick the stocks you want in Pouch. Nothing stays connected."
          foot={
            <Button variant="primary" size="lg" block busy={busy} onClick={() => wait(900, () => setAt("pick"))}>
              Connect
            </Button>
          }
        >
          <ConnectArt />
        </SetupStep>
      );
    }
    if (at === "pick") {
      const total = list.reduce((n, a) => n + (a.valueUsdcRaw ?? 0n), 0n);
      return (
        <SetupStep
          back={back}
          title="Choose what to move"
          detail="Found in OKX Wallet"
          foot={
            <Button variant="primary" size="lg" block disabled={!list.length} onClick={() => move(0)}>
              Move {formatUsd(total)}
            </Button>
          }
        >
          <StockPicks
            found={IN_OKX}
            off={off}
            onFlip={(a) =>
              setOff((was) => {
                const next = new Set(was);
                if (!next.delete(a.token)) next.add(a.token);
                return next;
              })
            }
          />
        </SetupStep>
      );
    }
    if (at === "moving") {
      return (
        <SetupStep title="Confirm in OKX Wallet" detail="Each stock is its own move.">
          <StockMoves list={list} marks={marks} />
        </SetupStep>
      );
    }
    if (at === "arrived") {
      return (
        <div className="setup">
          <div className="landed-in">
            <Landing landed />
            <h2 className="h2">In your Pouch</h2>
            <Money usdcRaw={list.reduce((n, a) => n + (a.valueUsdcRaw ?? 0n), 0n)} size="xl" />
          </div>
          <div className="stack-panels">
            <Button variant="primary" size="lg" block onClick={home}>
              Go to Home
            </Button>
          </div>
        </div>
      );
    }
    return (
      <SetupStep step={4} title="Where are your stocks?">
        <StockDoors />
      </SetupStep>
    );
  };

  return (
    <div
      className="phone-in"
      data-tabs={TAB[at] ? "" : undefined}
      onClickCapture={(e) => {
        const link = (e.target as Element).closest("a");
        if (!link) return;
        // A link here leads to another screen of this phone, never off the page.
        e.preventDefault();
        e.stopPropagation();
        const path = new URL(link.href).pathname;
        const token = path.startsWith("/stocks/") ? path.slice(8) : undefined;
        if (token) setStock(token);
        const to = token ? "stock" : LINKS[path];
        if (to) setAt(to);
      }}
    >
      {screen()}
      {TAB[at] ? (
        <nav className="nav" aria-label="Places in the app">
          <Tabs at={TAB[at]} />
        </nav>
      ) : null}
      {sheet && order ? (
        <div className="phone-over">
          <div className="sheet">
            <span className="grab" />
            <PasskeyConfirm
              title="Check this payment"
              rows={reviewRows(order, SELF, RATES)}
              keep={keeps(order, RATES)}
              confirmLabel={verb(order, SELF, RATES)}
              busy={busy}
              onConfirm={pay}
              onClose={() => {
                if (!busy) setSheet(false);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

const Who = ({ name }: { name: string }) => (
  <>
    <Avatar name={name} size="md" />
    {name}
  </>
);

interface Typing {
  /** What is typed already. */
  typed: string;
  onBack: () => void;
  onReview: (o: Order) => void;
}

/** Paying in dollars from a stock. */
function Amount({ typed, onBack, onReview }: Typing) {
  const [input, setInput] = useState<AmountInput>({ unit: "usd", text: typed });
  const raw = amountValue(input).value;
  const order = raw > 0n && raw <= MOST ? payOrder(raw) : undefined;
  const left = order ? keeps(order, RATES)?.value : undefined;
  const hint = left
    ? `You keep about ${left}`
    : raw > 0n
      ? `You can spend up to ${formatUsd(MOST)}`
      : `${shares(AAPL.raw, AAPL)} available`;
  return (
    <Page path="/pay" title={<Who name={CAFE} />} onBack={onBack}>
      <div className="fill">
        <AmountEntry
          input={input}
          onInput={setInput}
          over={raw > 0n && !order}
          pick={
            <Pick
              label="Pay from"
              mark={<StockTile token={AAPL.token} size="sm" />}
              text="From AAPL"
              value={AAPL.token}
              onValue={() => undefined}
              options={[{ value: AAPL.token, label: "AAPL" }]}
            />
          }
          hint={hint}
        />
        <Button variant="primary" size="lg" block disabled={!order} onClick={() => order && onReview(order)}>
          Continue
        </Button>
      </div>
    </Page>
  );
}

/** Giving someone the stock itself. */
function Send({ typed, onBack, onReview }: Typing) {
  const [input, setInput] = useState<AmountInput>({ unit: "shares", text: typed });
  const raw = amountValue(input).value;
  const order = raw > 0n ? sendOrder(raw) : undefined;
  const left = order ? keeps(order, RATES)?.value : undefined;
  return (
    <Page path="/send" title={<Who name={ADA} />} onBack={onBack}>
      <div className="fill">
        <AmountEntry
          input={input}
          onInput={setInput}
          ticker="NVDA"
          over={!!order && !left}
          pick={
            <Pick
              label="Send from"
              mark={<StockTile token={NVDA.token} size="sm" />}
              text="From NVDA"
              value={NVDA.token}
              onValue={() => undefined}
              options={[{ value: NVDA.token, label: "NVDA" }]}
            />
          }
          hint={left ? `You keep about ${left}` : `${shares(NVDA.raw, NVDA)} available`}
        />
        <Button variant="primary" size="lg" block disabled={!left} onClick={() => order && onReview(order)}>
          Continue
        </Button>
      </div>
    </Page>
  );
}

function Home({ onAdd }: { onAdd: () => void }) {
  const [range, setRange] = useState<RangeKey>("1D");
  const now = useNow();
  const history = useMemo(() => (now ? sampleHistory(range, now) : undefined), [range, now]);
  const items = useMemo(() => (now ? [coffee(now)] : []), [now]);
  return (
    <HomeView
      data={HOME}
      onAdd={onAdd}
      line={{ range, onRange: setRange, history, failed: false, items, nameOf: () => CAFE }}
    />
  );
}

const DAY = [WAD + WAD / 143n, WAD + WAD / 88n, WAD - WAD / 240n];
function Stocks() {
  return (
    <Page path="/holdings">
      <div className="card">
        {HELD.map((h, i) => {
          const stock = stockByToken(h.token);
          const move = { e8: h.priceE8, growthWad: DAY[i] ?? null };
          return stock ? <StockRow key={h.token} stock={stock} shares={h.raw} move={move} /> : null;
        })}
      </div>
    </Page>
  );
}

function Stock({ token }: { token: string }) {
  const [range, setRange] = useState<RangeKey>("1W");
  const now = useNow();
  const history = useMemo(() => (now ? sampleHistory(range, now) : undefined), [range, now]);
  const items = useMemo(() => (now ? lately(now).slice(0, 1) : []), [now]);
  const stock = stockByToken(token);
  const held = HOME.kind === "ready" ? HOME.stocks.find((s) => s.token === token) : undefined;
  if (!stock) return null;
  return (
    <StockView
      stock={stock}
      history={history}
      failed={false}
      priceNow={held?.shareE8 ?? null}
      priceFailed={false}
      range={range}
      onRange={setRange}
      yours={held}
      items={items}
      nameOf={nameOf}
    />
  );
}

function Activity() {
  const now = useNow();
  const days = now ? byDay(lately(now), new Date(now * 1_000)) : [];
  return (
    <Page path="/activity">
      {days.map((d) => (
        <section key={d.day} className="card" aria-label={d.day}>
          <div className="card-head">
            <h2 className="day">{d.day}</h2>
          </div>
          {d.items.map((i) => (
            <ActivityRow key={i.id} item={i} name={nameOf(i)} onOpen={() => undefined} />
          ))}
        </section>
      ))}
    </Page>
  );
}

/** A code at the counter. Someone scans it a moment later. */
function Counter({ later, onBack }: { later: (ms: number, work: () => void) => void; onBack: () => void }) {
  const [paid, setPaid] = useState(false);
  useEffect(() => {
    if (!paid) later(3_600, () => setPaid(true));
  }, [paid, later]);
  return (
    <Page path="/business" title={CAFE} onBack={onBack}>
      <Till
        amount={formatUsd(9_500_000n)}
        status={paid ? "paid" : "open"}
        link="https://usepouch.xyz"
        onDone={() => setPaid(false)}
      />
    </Page>
  );
}
