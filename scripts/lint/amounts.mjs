// R1 guard (technical.md §6.1): fails when floating-point helpers appear in code that handles amounts.
// Allow a line by ending it with `// r1-ok: <reason>`.
import {readdirSync, readFileSync, statSync} from "node:fs";
import {join, relative} from "node:path";

const root = new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const scanned = ["packages/shared/src", "packages/sdk/src", "apps/api/src", "apps/web/src"];
const banned = [/\bparseFloat\(/, /\bNumber\(/, /\.toFixed\(/, /\bMath\.(round|floor|ceil|trunc)\(/, /\bparseInt\(/];

function* files(dir) {
  let entries = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const p = join(dir, name);
    if (name === "node_modules" || name === "dist") continue;
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(ts|tsx|mts)$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name)) yield p;
  }
}

let problems = 0;
for (const dir of scanned) {
  for (const file of files(join(root, dir))) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (line.includes("// r1-ok:")) return;
      for (const re of banned) {
        if (re.test(line)) {
          problems++;
          console.error(`${relative(root, file)}:${i + 1}: ${re} (R1: amounts are bigint; add "// r1-ok: why" if this isn't an amount)`);
        }
      }
    });
  }
}
if (problems) process.exit(1);
console.log("R1 guard: no floating-point helpers in amount-handling code.");
