/** A receipt as a picture (product.md §5.3): the amounts, the date and the transaction. Never a balance or a saved name. */

export interface SharedReceipt {
  title: string;
  amount: string;
  lines: readonly { label: string; value: string }[];
  txHash: string;
}

const W = 1080;
const PAD = 84;
const LINE = 76;

export function drawReceipt(r: SharedReceipt): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const top = 420;
  canvas.width = W;
  canvas.height = top + r.lines.length * LINE + 230;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("no canvas");
  const family = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "serif";
  const text = (s: string, x: number, y: number, font: string, colour: string, align: CanvasTextAlign = "left") => {
    c.font = font;
    c.fillStyle = colour;
    c.textAlign = align;
    c.fillText(s, x, y, W - 2 * PAD);
  };
  const sans = family("--font-sans");
  c.fillStyle = "#0c1015";
  c.fillRect(0, 0, W, canvas.height);
  const sky = c.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, "#0b0a24");
  sky.addColorStop(1, "#40419a");
  c.fillStyle = sky;
  c.fillRect(0, 0, W, 330);
  text("Pouch", PAD, 104, `500 44px ${family("--font-display")}`, "#ffffff");
  text(r.title, PAD, 200, `500 40px ${sans}`, "#dfe3ff");
  text(r.amount, PAD, 286, `600 76px ${sans}`, "#ffffff");
  r.lines.forEach((l, i) => {
    const y = top + i * LINE;
    text(l.label, PAD, y, `400 34px ${sans}`, "#a9b4c0");
    text(l.value, W - PAD, y, `500 34px ${sans}`, "#ffffff", "right");
  });
  const end = top + r.lines.length * LINE + 40;
  text("Check it on X Layer", PAD, end, `500 30px ${sans}`, "#a9b4c0");
  text(r.txHash, PAD, end + 46, `400 24px ${family("--font-mono")}`, "#a9b4c0");
  return canvas;
}

/** The phone's share sheet, or a download where there isn't one. */
export async function shareReceipt(r: SharedReceipt): Promise<void> {
  const canvas = drawReceipt(r);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("no picture");
  const file = new File([blob], `pouch-receipt-${r.txHash.slice(2, 10)}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch((e: unknown) => {
      // They closed the share sheet.
      if (!(e instanceof DOMException && e.name === "AbortError")) throw e;
    });
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
