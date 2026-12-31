/** What this browser remembers besides the account itself, and how to make it forget. None of it is sent anywhere. */

const TERMS = "pouch.terms";
const NEXT = "pouch.next";

export interface Terms {
  v: 1;
  /** ISO 3166 code, chosen by the person. */
  country: string;
  at: string;
}

export function loadTerms(): Terms | null {
  try {
    const t = JSON.parse(localStorage.getItem(TERMS) ?? "null") as Terms | null;
    return t?.v === 1 && /^[A-Z]{2}$/.test(t.country) ? t : null;
  } catch {
    return null;
  }
}
export function saveTerms(country: string): void {
  try {
    localStorage.setItem(TERMS, JSON.stringify({ v: 1, country, at: new Date().toISOString() } satisfies Terms));
  } catch {
    // Without storage the account can't be saved either, and that step explains it.
  }
}

const PAYABLE = /^\/(pay|checkout)\/0x[0-9a-f]{64}$/;
/** Only a payment request or a checkout can be returned to after signing up, so a link can't send anyone elsewhere. */
export const comeBackTo = (path: string) => {
  if (PAYABLE.test(path)) sessionStorage.setItem(NEXT, path);
};
export function takeNext(): string {
  const path = sessionStorage.getItem(NEXT) ?? "";
  sessionStorage.removeItem(NEXT);
  return PAYABLE.test(path) ? path : "/home";
}

/** The account leaves this browser. The money stays where it is, and records of unsettled payments are kept. */
export function signOut(): void {
  localStorage.removeItem("pouch.account");
}

/** Everything Pouch ever stored here. */
export function forgetEverything(): void {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of Object.keys(store)) if (key.startsWith("pouch")) store.removeItem(key);
  }
}

/** Every ISO 3166 country code with people living there, and Kosovo (XK). Names come from the browser, in English like the rest of the app. */
const CODES =
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW";
export function countries(): { code: string; name: string }[] {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return CODES.split(" ")
    .map((code) => ({ code, name: names.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}
