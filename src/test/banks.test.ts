import { beforeEach, describe, expect, it } from "vitest";
import { db, databaseTables } from "@/lib/db";
import { CUSTOM_BANKS_KEY, LICENSED_BANKS, readCustomBanks, searchBankNames } from "@/lib/banks";
import { savePayment, saveSupplier, readAllData } from "@/lib/services";
import { createBackupJson, restoreBackupJson } from "@/lib/backup";
import { reportTextSummary } from "@/lib/reports";
import { emptyFilters } from "@/lib/report-data";
import type { PaymentDraft } from "@/types";

beforeEach(async () => { await Promise.all(databaseTables.map((table) => db.table(table).clear())); });
async function draft(): Promise<PaymentDraft> {
  const supplierId = await saveSupplier({ name: "Bank test supplier", phone: "", description: "" });
  return { supplierId, paymentDate: "2026-12-05", method: "bank", amount: 1000, description: "", reference: "", location: "", allocations: [], cheques: [] };
}

describe("bank selections", () => {
  it("contains all 30 licensed banks, including the six specialised banks", () => {
    expect(LICENSED_BANKS).toHaveLength(30);
    expect(new Set(LICENSED_BANKS.map((bank) => bank.name)).size).toBe(30);
    expect(searchBankNames("NSB")).toEqual(["National Savings Bank"]);
    expect(searchBankNames("RDB")).toEqual(["Pradeshiya Sanwardhana Bank"]);
    expect(searchBankNames("HDFC")).toEqual(["Housing Development Finance Corporation Bank of Sri Lanka"]);
    expect(searchBankNames("SDB")).toEqual(["SANASA Development Bank PLC"]);
    expect(searchBankNames("SLSB")).toEqual(["Sri Lanka Savings Bank Ltd."]);
    expect(searchBankNames("SMIB")).toEqual(["State Mortgage and Investment Bank"]);
  });
  it("searches full names, abbreviations and custom banks without case-sensitive duplicates", () => {
    expect(searchBankNames("hnb")).toEqual(["Hatton National Bank PLC"]);
    expect(searchBankNames("hsbc")).toEqual(["The Hongkong & Shanghai Banking Corporation Ltd."]);
    expect(searchBankNames("co-op", ["Village Co-op", " village co-op "])).toEqual(["Village Co-op"]);
  });
  it("allows bank transfers without either optional bank field", async () => {
    const id = await savePayment(await draft());
    expect(await db.payments.get(id)).toMatchObject({ fromBank: "", toBank: "", amount: 1000 });
  });
  it("preserves from/to banks and custom names through edits and backup restore", async () => {
    const input = { ...await draft(), fromBank: "Bank of Ceylon", toBank: " Local Co-op " };
    const id = await savePayment(input);
    expect(await db.payments.get(id)).toMatchObject({ fromBank: "Bank of Ceylon", toBank: "Local Co-op" });
    await savePayment({ ...input, toBank: "local co-op" }, id);
    expect(readCustomBanks((await db.settings.get(CUSTOM_BANKS_KEY))?.value)).toEqual(["Local Co-op"]);
    const backup = await createBackupJson();
    await db.payments.clear(); await db.settings.clear();
    await restoreBackupJson(backup);
    expect(await db.payments.get(id)).toMatchObject({ fromBank: "Bank of Ceylon", toBank: "local co-op" });
    expect(readCustomBanks((await db.settings.get(CUSTOM_BANKS_KEY))?.value)).toEqual(["Local Co-op"]);
    expect(reportTextSummary(await readAllData(), emptyFilters)).toContain("Bank of Ceylon → local co-op");
  });
  it("saves an optional bank separately from cheque account or party details", async () => {
    const input = await draft();
    input.method = "cheque";
    input.cheques = [{ type: "Party Cheque", number: "101", description: "", dateGiven: "2026-12-05", chequeDate: "2026-12-10", chequeOf: "Account owner", amount: 1000, allocations: [], bank: "Sampath Bank PLC" }];
    const id = await savePayment(input);
    const cheque = await db.cheques.where("paymentId").equals(id).first();
    expect(cheque).toMatchObject({ bank: "Sampath Bank PLC", chequeOf: "Account owner", amount: 1000 });
    const oldCheque = input.cheques[0];
    if (!oldCheque) throw new Error("Missing test cheque");
    delete oldCheque.bank;
    await savePayment(input, id);
    expect(await db.cheques.where("paymentId").equals(id).first()).toMatchObject({ bank: "", chequeOf: "Account owner" });
  });
});