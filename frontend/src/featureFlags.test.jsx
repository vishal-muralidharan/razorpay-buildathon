// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { api } from "./api";
import { FeatureFlagProvider } from "./FeatureFlags";

vi.mock("./components/CategoryChart", () => ({ default: () => <p>chart</p> }));
vi.mock("./api", () => ({
  api: {
    getFeatureFlags: vi.fn(), getSummary: vi.fn(), getLiveFeed: vi.fn(), listTransactions: vi.fn(), getTransaction: vi.fn(),
    getAudit: vi.fn(), createCustomer: vi.fn(), createOrder: vi.fn(), verifyRegistration: vi.fn(),
  },
}));

const TRANSACTION = { id: 7, customer_name: "Asha", amount: 100, decline_code: "U30", decline_category: "BANK_OUTAGE", status: "PENDING", retry_count: 1, failed_at: "2026-12-01T10:00:00Z" };
const nudge = { channel: "whatsapp", message: "Pick a date: https://x.test/schedule?token=a.b.c", self_schedule_options: '["2030-01-01"]', sent_at: "2026-12-01T10:00:00Z", simulated: true };

async function open(path, flags) {
  api.getFeatureFlags.mockImplementation(async () => {
    if (!flags) throw new Error("offline");
    return flags;
  });
  render(<FeatureFlagProvider><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></FeatureFlagProvider>);
  await waitFor(() => expect(api.getFeatureFlags).toHaveBeenCalled());
}
async function openDrawer(flags) {
  await open("/", flags);
  fireEvent.click(await screen.findByText("Asha"));
  await screen.findByText(/Diagnose$/);
}
const button = (name) => screen.queryByRole("button", { name });

describe("feature flags in the dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getSummary.mockResolvedValue(null);
    api.getLiveFeed.mockResolvedValue([]);
    api.listTransactions.mockResolvedValue([TRANSACTION]);
    api.getTransaction.mockResolvedValue({ ...TRANSACTION, customer: { name: "Asha" }, mandate: { merchant_name: "M", bank_name: "B", subscription_age_days: 1 }, nudges: [nudge] });
    api.getAudit.mockResolvedValue({ chain_valid: true, entries: [] });
  });
  afterEach(cleanup);

  it("shows everything when the flags cannot be read", async () => {
    await openDrawer(null);
    expect(screen.getByText("chart")).toBeTruthy();
    expect(screen.getByText("Live decision feed")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Setup Mandate" })).toBeTruthy();
    expect(button("2. Schedule retry").disabled).toBe(false);
    expect(button("3. Execute via Razorpay").disabled).toBe(false);
    expect(button(/4th retry/)).toBeTruthy();
    expect(button("Pick 2030-01-01")).toBeTruthy();
  });

  it("takes away the chart, the feed and the setup link", async () => {
    await open("/", { categoryChart: false, liveFeed: false, mandateSetup: false });
    await waitFor(() => expect(screen.queryByText("chart")).toBeNull());
    expect(screen.queryByText("Live decision feed")).toBeNull();
    expect(screen.queryByRole("link", { name: "Setup Mandate" })).toBeNull();
    expect(await screen.findByText("Asha")).toBeTruthy();
  });

  it("stops scheduling and sending, and says so", async () => {
    await openDrawer({ retryScheduling: false, retryExecution: false });
    expect(button("2. Schedule retry").disabled).toBe(true);
    expect(button("3. Execute via Razorpay").disabled).toBe(true);
    expect(screen.getByText(/Scheduling retries is off/)).toBeTruthy();
    expect(screen.getByText(/Sending retries is off/)).toBeTruthy();
    expect(button("1. Diagnose").disabled).toBe(false);
  });

  it("takes away the demo buttons", async () => {
    await openDrawer({ demoTools: false });
    expect(button(/4th retry/)).toBeNull();
    expect(button("Pick 2030-01-01")).toBeNull();
    expect(button("2. Schedule retry")).toBeTruthy();
  });

  it("closes the pages for customers", async () => {
    await open("/checkout", { mandateSetup: false });
    expect(await screen.findByRole("heading", { name: "This page is off for now" })).toBeTruthy();
    expect(button(/Setup Mandate/)).toBeNull();
    cleanup();
    await open(`/schedule?token=a.${btoa('{"txn_id":7}')}.c`, { selfScheduling: false });
    expect(await screen.findByText(/We will retry your payment automatically/)).toBeTruthy();
    expect(button("Confirm Date")).toBeNull();
  });
});
