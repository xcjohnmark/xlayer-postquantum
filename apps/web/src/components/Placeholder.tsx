import { isBare, type ScreenPath, screen } from "../routes";
import { ScreenCap } from "./ScreenCap";

/**
 * A screen not built yet (Stages 9–13): its cap and title, or just the title on a bare screen, so routing, the
 * shell, the CSP and the service worker can be checked before the screen lands.
 */
export function Placeholder({ path }: { path: ScreenPath }) {
  const s = screen(path);
  if (isBare(path)) return <h1 className="title">{s.title}</h1>;
  return <ScreenCap path={path} />;
}
