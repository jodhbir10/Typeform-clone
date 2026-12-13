import Share from "../../../../features/share/Share";
export default async function SharePage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  return <Share id={formId} />;
}
