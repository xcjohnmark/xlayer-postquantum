import { FEE_TO_ADDRESS } from "@app/shared";

/** The relayer (apps/api): it pays the network fee for payments this app has signed. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "https://api.usepouch.xyz";

/** Who may receive Pouch's fee. The app refuses any other address the relayer names. The variable is for testing. */
export const FEE_TO = (process.env.NEXT_PUBLIC_FEE_TO || FEE_TO_ADDRESS || "").toLowerCase();
