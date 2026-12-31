import Link from "next/link";
import { isBare, type ScreenPath, screen } from "../routes";
import { ScreenCap } from "./ScreenCap";

/**
 * A screen not built yet (Stages 9–13): it says so. Nothing in the app links to one, so only a typed address shows it.
 */
export function Placeholder({ path }: { path: ScreenPath }) {
  const s = screen(path);
  const soon = (
    <div className="flow stack-panels">
      <p>This screen isn't built yet.</p>
      <Link className="btn btn-block" href="/home">
        Go to Home
      </Link>
    </div>
  );
  if (isBare(path)) {
    return (
      <>
        <h1 className="title">{s.title}</h1>
        {soon}
      </>
    );
  }
  return (
    <>
      <ScreenCap path={path} />
      <div className="content">
        <div className="content-in">{soon}</div>
      </div>
    </>
  );
}
