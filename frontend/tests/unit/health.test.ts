import { afterEach, expect, test, vi } from "vitest";
import { checkHealth } from "../../src/lib/api/client";

afterEach(() => vi.unstubAllGlobals());

test("accepts a healthy API", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ status: "ok" }));
  expect(await checkHealth()).toBe(true);
});

test("rejects an unexpected response shape", async () => {
  vi.stubGlobal("fetch", async () => Response.json(null));
  expect(await checkHealth()).toBe(false);
});

test("does not report a failed request as healthy", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  await expect(checkHealth()).rejects.toThrow("Health request failed");
});
