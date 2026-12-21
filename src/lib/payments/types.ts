export type ProviderId = "bank_transfer" | "casys";

export interface PaymentRecord {
  id: string; user_id: string; provider: ProviderId; amount_mkd: number; currency: string; reference_code: string; status: string;
}

export type Checkout =
  /** Show payment instructions (e.g. bank transfer). Activation happens when an admin confirms receipt. */
  | { type: "instructions" }
  /** Auto-submit an HTML form to the provider's hosted payment page (card data never touches our servers). */
  | { type: "form_post"; action: string; fields: Record<string, string> }
  /** Redirect to a provider-hosted URL. */
  | { type: "redirect"; url: string };

export interface CallbackResult {
  paymentReference: string; // our reference_code
  status: "paid" | "failed";
  providerReference?: string;
  amountMkd?: number;
  payload: Record<string, string>; // sanitised — never card data
}

export interface PaymentProvider {
  id: ProviderId;
  /** True only when every credential the provider needs is configured. */
  isConfigured(): boolean;
  createCheckout(payment: PaymentRecord, ctx: { siteUrl: string; customerName: string; customerEmail: string; locale: string }): Promise<Checkout>;
  /** Verify a provider callback (signature/checksum). Must throw on an invalid signature. */
  verifyCallback?(params: Record<string, string>): Promise<CallbackResult>;
}
