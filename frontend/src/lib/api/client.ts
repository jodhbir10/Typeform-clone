const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export async function checkHealth(): Promise<boolean> {
  const response = await fetch(baseUrl + "/health", { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Health request failed");

  const result: unknown = await response.json();
  return typeof result === "object" && result !== null &&
    "status" in result && result.status === "ok";
}
