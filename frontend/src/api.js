import { BASE_URL } from "./config";

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer secret-vela" // Mock auth token for the demo
    },
    ...options,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* ignore parse errors */
    }
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const api = {
  getFeatureFlags: () => request("/feature-flags"),
  getSummary: () => request("/dashboard/summary"),
  getLiveFeed: (limit = 20) => request(`/dashboard/live-feed?limit=${limit}`),
  listTransactions: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/transactions${qs ? `?${qs}` : ""}`);
  },
  getTransaction: (id) => request(`/transactions/${id}`),
  diagnose: (transaction_id) =>
    request("/diagnose", { method: "POST", body: JSON.stringify({ transaction_id }) }),
  predictWindow: (customerId) => request(`/predict-retry-window/${customerId}`),
  scheduleRetry: (transaction_id) =>
    request("/schedule-retry", { method: "POST", body: JSON.stringify({ transaction_id }) }),
  executeRetry: (transaction_id) =>
    request("/execute-retry", { method: "POST", body: JSON.stringify({ transaction_id }) }),
  chooseDate: (transaction_id, chosen_date, token) =>
    request("/customer-choose-date", {
      method: "POST",
      body: JSON.stringify({ transaction_id, chosen_date, token }),
    }),
  getAudit: (transactionId) => request(`/audit/${transactionId}`),
  createCustomer: (data) => request("/registration/customers", { method: "POST", body: JSON.stringify(data) }),
  createOrder: (data) => request("/registration/orders", { method: "POST", body: JSON.stringify(data) }),
  verifyRegistration: (data) => request("/registration/verify", { method: "POST", body: JSON.stringify(data) }),
};
