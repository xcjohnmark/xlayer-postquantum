"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { iconClose, iconNotifications, iconSearch } from "../icons/generated";
import { type Filter, matches, NOTABLE } from "../lib/find";
import { useAccount, useActivity, useLive, useNameOf } from "../lib/queries";
import { ActivityList, byDay, describe } from "./ActivityList";
import { Segmented } from "./AmountEntry";
import { Button } from "./Button";
import { ErrorNote } from "./ErrorNote";
import { Field } from "./Field";
import { NoAccount, NotLive } from "./Gate";
import { Icon } from "./Icon";
import { Page } from "./Page";
import { Wait } from "./Status";

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "in", label: "In" },
  { value: "out", label: "Out" },
  { value: "trades", label: "Trades" },
];

export const ActivityScreen = () => <Feed path="/activity" />;
/** The same history, with only what the person didn't do themselves (product.md §5.6). */
export const NotificationsScreen = () => <Feed path="/notifications" />;

function Feed({ path }: { path: "/activity" | "/notifications" }) {
  const notices = path === "/notifications";
  const [filter, setFilter] = useState<Filter>("all");
  /** Undefined while the search field is put away. */
  const [search, setSearch] = useState<string>();
  const nameOf = useNameOf();
  const account = useAccount();
  const live = useLive();
  const { feed, older } = useActivity(live.data ? account?.address : undefined);
  const all = (feed.data?.items ?? []).filter((i) => !notices || NOTABLE.includes(i.kind));
  let body: ReactNode = null;
  if (account === null) body = <NoAccount />;
  else if (account && !live.data) body = <NotLive checking={live.isPending} failed={!!live.error} />;
  else if (feed.data) {
    const shown = all.filter((i) => {
      const d = describe(i, nameOf(i));
      return matches(i, `${d.title} ${d.detail} ${d.amount}`, filter, search ?? "");
    });
    const narrowed = filter !== "all" || !!search?.trim();
    body = (
      <>
        {search === undefined ? null : (
          <Field
            label="Search"
            type="search"
            value={search}
            autoComplete="off"
            autoFocus
            onChange={(e) => setSearch(e.target.value)}
            hint="A name, a stock, an amount or an address"
          />
        )}
        {!notices && all.length ? (
          <Segmented label="Show" value={filter} onValue={setFilter} options={FILTERS} />
        ) : null}
        {feed.error ? (
          <ErrorNote text="We can't check for new activity right now. This list may be out of date." />
        ) : null}
        {shown.length ? (
          byDay(shown, new Date()).map((g) => (
            <section key={g.day} className="stack-panels" aria-label={g.day}>
              <h2 className="group-title">{g.day}</h2>
              <div className="card">
                <ActivityList items={g.items} nameOf={nameOf} />
              </div>
            </section>
          ))
        ) : narrowed ? (
          <p className="muted">
            Nothing here matches{feed.data.more ? " so far. Older activity isn't loaded yet." : "."}
          </p>
        ) : (
          <section className="empty">
            <p>
              {notices
                ? "Nothing yet. Money you receive and changes to your account's security show here."
                : "Nothing yet. Money you receive, pay or send shows here."}
            </p>
            <Link className="btn btn-primary btn-lg" href="/receive">
              Receive money
            </Link>
          </section>
        )}
        {older.error ? <ErrorNote text="We couldn't load older activity. Try again." /> : null}
        {feed.data.more ? (
          <Button block busy={older.isPending} onClick={() => older.mutate()}>
            Show older
          </Button>
        ) : null}
      </>
    );
  } else if (feed.error) {
    body = (
      <>
        <ErrorNote text="We can't load your activity right now. Your money isn't affected." />
        <Button block busy={feed.isFetching} onClick={() => void feed.refetch()}>
          Try again
        </Button>
      </>
    );
  } else if (account) body = <Wait text="Reading your history from X Layer" />;
  const end = notices ? (
    <Link className="btn btn-icon" href="/settings/notifications" aria-label="Notices on this device">
      <Icon icon={iconNotifications} />
    </Link>
  ) : all.length ? (
    <Button
      icon={search === undefined ? iconSearch : iconClose}
      aria-label={search === undefined ? "Search" : "Close search"}
      onClick={() => setSearch(search === undefined ? "" : undefined)}
    />
  ) : null;
  return (
    <Page path={path} end={end}>
      {body}
    </Page>
  );
}
