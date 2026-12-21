import "server-only";
import type { PaymentProvider, ProviderId } from "./types";
import { bankTransfer } from "./providers/bank-transfer";
import { casys } from "./providers/casys";

const ALL: Record<ProviderId, PaymentProvider> = { bank_transfer: bankTransfer, casys };

/** Providers enabled via PAYMENT_PROVIDERS (comma separated) AND fully configured. */
export function enabledProviders(): PaymentProvider[] {
  const wanted = (process.env.PAYMENT_PROVIDERS ?? "bank_transfer").split(",").map((s) => s.trim()).filter(Boolean);
  return wanted.filter((id): id is ProviderId => id in ALL).map((id) => ALL[id]).filter((p) => p.isConfigured());
}

export function getProvider(id: string): PaymentProvider | null {
  return enabledProviders().find((p) => p.id === id) ?? null;
}
