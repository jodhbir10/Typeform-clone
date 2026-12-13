const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export async function checkHealth(): Promise<boolean> {
  const response = await fetch(baseUrl + "/health", {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Health request failed");

  const result: unknown = await response.json();
  return (
    typeof result === "object" &&
    result !== null &&
    "status" in result &&
    result.status === "ok"
  );
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly field?: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(baseUrl + path, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(
      error?.errors?.[0]?.message ?? error?.message ?? "Request failed",
      response.status,
      error?.errors?.[0]?.field,
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
