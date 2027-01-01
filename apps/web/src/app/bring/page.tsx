import type { Metadata } from "next";
import { BringScreen } from "../../components/BringScreen";

export const metadata: Metadata = { title: "Bring your stocks" };

export default function Page() {
  return <BringScreen />;
}
