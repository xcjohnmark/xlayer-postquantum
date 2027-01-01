import { Numbers } from "../../components/Numbers";
import numbers from "../../numbers.json";

export const metadata = { title: "Numbers" };

export default function Page() {
  return <Numbers data={numbers} />;
}
