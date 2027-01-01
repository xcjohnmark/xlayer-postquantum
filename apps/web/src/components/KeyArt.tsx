import { iconPasskey } from "../icons/generated";
import { Icon } from "./Icon";

/** A fingerprint that fills from the bottom while the device is asking for one. */
export function KeyArt({ reading }: { reading: boolean }) {
  return (
    <span className="key-art" data-reading={reading ? "" : undefined} aria-hidden="true">
      <Icon icon={iconPasskey} />
      <Icon icon={iconPasskey} />
    </span>
  );
}
