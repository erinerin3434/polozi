import type { PaymentProvider } from "../types";

/** Manual bank transfer: the student pays with the reference code; an admin confirms receipt in the admin panel. */
export const bankTransfer: PaymentProvider = {
  id: "bank_transfer",
  isConfigured: () => true, // details are configured in app_settings.bank_transfer; the UI hides the method if they are missing
  async createCheckout() {
    return { type: "instructions" };
  },
};
