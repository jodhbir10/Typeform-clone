// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Home from "../../src/app/status/page";
import { Providers } from "../../src/app/providers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("a failed recheck replaces cached success and a retry can recover", async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ status: "ok" }))
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(Response.json({ status: "ok" }));
  vi.stubGlobal("fetch", request);
  render(<Providers><Home /></Providers>);
  await screen.findByText("API and database connected");
  fireEvent.click(screen.getByRole("button"));
  await screen.findByText("Connection unavailable");
  fireEvent.click(screen.getByRole("button"));
  await screen.findByText("API and database connected");
  expect(request).toHaveBeenCalledTimes(3);
});
