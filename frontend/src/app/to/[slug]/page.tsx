"use client";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { publication } from "../../../lib/api/publication";
import { ApiError } from "../../../lib/api/client";
import FormPlayer from "../../../features/respondent/FormPlayer";

export default function PublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const result = useQuery({
    queryKey: ["public", slug],
    queryFn: () => publication.read(slug),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  if (result.isPending)
    return (
      <main className="empty" role="status">
        Opening form…
      </main>
    );
  if (result.isError) {
    const code = result.error instanceof ApiError ? result.error.status : 0;
    return (
      <main className="empty min-h-dvh p-6">
        <h1 className="text-3xl">
          {code === 410
            ? "This form is closed"
            : code === 404
              ? "Form not found"
              : "We couldn’t open this form"}
        </h1>
        <p>
          {code === 410
            ? "Thanks for stopping by. This form is no longer accepting responses."
            : code === 404
              ? "Check the link and try again."
              : "Check your connection and try again."}
        </p>
        {code !== 404 && (
          <button className="primary" onClick={() => result.refetch()}>
            Try again
          </button>
        )}
      </main>
    );
  }
  const issued = result.data;
  return (
    <FormPlayer
      key={issued.version_id}
      form={issued.form}
      submit={(answers, key) => publication.submit(slug, issued, key, answers)}
    />
  );
}
