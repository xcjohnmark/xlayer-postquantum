import "../../styles/docs.css";
import { DocPage, docMetadata } from "../../components/Docs";

/** The address the SDK and older links know. The page itself belongs to the docs. */
export const metadata = docMetadata("developers");

export default function Page() {
  return <DocPage slug="developers" />;
}
