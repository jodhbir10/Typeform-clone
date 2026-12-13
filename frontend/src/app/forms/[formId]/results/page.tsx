import Results from "../../../../features/results/Results";
export default async function ResultsPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  return <Results key={formId} id={formId} />;
}
