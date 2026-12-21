import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { cpayChecksum } from "./providers/casys";

describe("cpayChecksum", () => {
  it("builds the header from names and byte lengths", () => {
    const { header, checksum } = cpayChecksum([["AmountToPay", "29900"], ["Details1", "Премиум"]], "KEY");
    expect(header).toBe("02AmountToPay,Details1,005014");
    expect(checksum).toBe(createHash("md5").update(header + "29900Премиум" + "KEY").digest("hex").toUpperCase());
  });
});
