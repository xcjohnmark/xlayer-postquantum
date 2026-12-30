export const metadata = { title: "Not found" };

/** Replaces Next's default 404, whose inline style attributes the CSP blocks (plan 8.5.3). */
export default function NotFound() {
  return (
    <div className="empty">
      <h1 className="title">This page doesn't exist.</h1>
      <p>Check the link, or go back to Pouch.</p>
      <a className="btn btn-primary" href="/">
        Go to Pouch
      </a>
    </div>
  );
}
