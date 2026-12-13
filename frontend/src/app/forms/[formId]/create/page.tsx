import Builder from "../../../../features/builder/Builder";
export default async function Create({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  return <Builder key={formId} id={formId} />;
}
