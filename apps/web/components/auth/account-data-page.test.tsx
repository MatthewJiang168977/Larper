import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/larper-os/toaster";
import { AccountDataPage } from "./account-data-page";

vi.mock("@/app/larper-os", () => ({ larperOsClassName: "larper-os" }));

const api = vi.fn<(path: string, init?: RequestInit) => Promise<unknown>>();
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  useApi: () => api,
}));

beforeEach(() => {
  api.mockReset();
  URL.createObjectURL = vi.fn(() => "blob:export");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("your data inside the account window", () => {
  it("still raises the 'data downloaded' toast when the copy is saved", { timeout: 20000 }, async () => {
    api.mockResolvedValue({ version: 1, journal: [] });
    render(
      <ToastProvider>
        <AccountDataPage
          privacy={{ export: true, deleteHistory: true, deleteAccount: true }}
          onAccountDeleted={() => {}}
        />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "download my data" }));
    expect(await screen.findByText("a copy of your data was downloaded.", {}, { timeout: 10000 })).toBeTruthy();
    expect(api).toHaveBeenCalledWith("/me/export");
  });
});
