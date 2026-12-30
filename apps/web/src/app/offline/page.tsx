export const metadata = { title: "Offline" };

/** plan 8.5.1: served by the service worker when a page can't be fetched. Nothing is ever sent offline. */
export default function Page() {
  return (
    <div className="empty">
      <h1 className="title">You're offline.</h1>
      <p>Nothing has been sent.</p>
    </div>
  );
}
