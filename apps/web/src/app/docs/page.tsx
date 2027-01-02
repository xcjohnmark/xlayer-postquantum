import "../../styles/docs.css";
import { DocPage, docMetadata } from "../../components/Docs";
import { HOME } from "../../lib/docs";

export const metadata = docMetadata(HOME);

export default function Page() {
  return <DocPage slug={HOME} />;
}
