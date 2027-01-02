import "../../../styles/docs.css";
import { DocPage, docMetadata } from "../../../components/Docs";
import { docPages, HOME } from "../../../lib/docs";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = () => docPages().flatMap(({ slug }) => (slug === HOME ? [] : [{ slug }]));
export const generateMetadata = async ({ params }: Props) => docMetadata((await params).slug);

export default async function Page({ params }: Props) {
  return <DocPage slug={(await params).slug} />;
}
