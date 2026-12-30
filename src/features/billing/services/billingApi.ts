import { api } from "@/lib/api";
import { getAuthToken } from "@/lib/authToken";

export type BillingSubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled";

export interface BillingStatusResponse {
  provider: string;
  min_commitment_months: number;
  trial_days: number;
  subscription: {
    plan: string;
    status: BillingSubscriptionStatus;
    current_period_end: string | null;
    commitment_ends_at: string | null;
    early_commitment_at: string | null;
    domain_eligible: boolean;
    can_early_commit: boolean;
    can_cancel: boolean;
    has_customer: boolean;
  } | null;
}

export interface CheckoutResponse {
  checkout_url: string;
  session_id: string;
}

const token = (): string | undefined => getAuthToken() ?? undefined;

export const billingApi = {
  getStatus: (): Promise<BillingStatusResponse> =>
    api.get<BillingStatusResponse>("/billing/status", token()),

  createSubscriptionCheckout: (): Promise<CheckoutResponse> =>
    api.post<CheckoutResponse>("/billing/checkout", {}, token()),

  createCustomerPortal: (): Promise<{ portal_url: string }> =>
    api.post<{ portal_url: string }>("/billing/portal", {}, token()),

  applyEarlyCommitment: (): Promise<BillingStatusResponse> =>
    api.post<BillingStatusResponse>("/billing/early-commitment", {}, token()),
};

/** Redirection vers Checkout / Portail (PSP-agnostique côté front) */
export const redirectToPaymentUrl = (url: string): void => {
  window.location.assign(url);
};
