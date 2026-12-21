import { createHash, timingSafeEqual } from "node:crypto";
import type { CallbackResult, PaymentProvider } from "../types";

/**
 * CaSys cPay (card payments, North Macedonia).
 *
 * IMPORTANT: Field names, the payment page URL and the checksum algorithm below follow the publicly described
 * cPay "simple" integration. They MUST be confirmed against the merchant integration specification that CaSys
 * provides with your merchant contract before enabling this provider in production (PAYMENT_PROVIDERS=...,casys).
 * Card data is entered only on the CaSys hosted page; this application never receives it.
 */
const env = () => ({
  url: process.env.CASYS_PAYMENT_URL ?? "",
  merchantId: process.env.CASYS_MERCHANT_ID ?? "",
  merchantName: process.env.CASYS_MERCHANT_NAME ?? "",
  key: process.env.CASYS_CHECKSUM_KEY ?? "",
});

/** cPay checksum: header = "NN" + names joined by "," + "," + 3-digit UTF-8 byte length of each value; checksum = MD5(header + values + key). */
export function cpayChecksum(fields: [string, string][], key: string) {
  const n = String(fields.length).padStart(2, "0");
  const names = fields.map(([k]) => k).join(",") + ",";
  const lens = fields.map(([, v]) => String(Buffer.byteLength(v, "utf8")).padStart(3, "0")).join("");
  const header = `${n}${names}${lens}`;
  const checksum = createHash("md5").update(header + fields.map(([, v]) => v).join("") + key, "utf8").digest("hex").toUpperCase();
  return { header, checksum };
}

export const casys: PaymentProvider = {
  id: "casys",
  isConfigured() {
    const e = env();
    return Boolean(e.url && e.merchantId && e.merchantName && e.key);
  },
  async createCheckout(payment, ctx) {
    const e = env();
    const prefix = ctx.locale === "mk" ? "" : `/${ctx.locale}`;
    const fields: [string, string][] = [
      ["AmountToPay", String(payment.amount_mkd * 100)],
      ["AmountCurrency", "MKD"],
      ["Details1", "Polozi.mk Premium"],
      ["Details2", payment.reference_code],
      ["PayToMerchant", e.merchantId],
      ["MerchantName", e.merchantName],
      ["PaymentOKURL", `${ctx.siteUrl}/api/payments/casys/return?result=ok`],
      ["PaymentFailURL", `${ctx.siteUrl}/api/payments/casys/return?result=fail&next=${encodeURIComponent(`${prefix}/app/upgrade/${payment.id}`)}`],
    ];
    const { header, checksum } = cpayChecksum(fields, e.key);
    return {
      type: "form_post",
      action: e.url,
      fields: { ...Object.fromEntries(fields), CheckSumHeader: header, CheckSum: checksum, Email: ctx.customerEmail },
    };
  },
  async verifyCallback(params) {
    const e = env();
    const header = params.ReturnCheckSumHeader ?? params.CheckSumHeader ?? "";
    const received = (params.ReturnCheckSum ?? "").toUpperCase();
    const count = Number(header.slice(0, 2));
    const names = header.slice(2).split(",").slice(0, count);
    if (!count || names.length !== count) throw new Error("invalid_checksum_header");
    const values = names.map((n) => params[n] ?? "");
    const expected = createHash("md5").update(header + values.join("") + e.key, "utf8").digest("hex").toUpperCase();
    const a = Buffer.from(expected);
    const b = Buffer.from(received);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("invalid_checksum");
    const result: CallbackResult = {
      paymentReference: params.Details2 ?? "",
      status: "paid",
      providerReference: params.cPayPaymentRef,
      amountMkd: params.AmountToPay ? Number(params.AmountToPay) / 100 : undefined,
      payload: { cPayPaymentRef: params.cPayPaymentRef ?? "", Details2: params.Details2 ?? "" },
    };
    return result;
  },
};
