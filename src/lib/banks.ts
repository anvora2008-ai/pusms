import { db } from "@/lib/db";

// CBSL register: 24 commercial and 6 specialised banks (31 December 2025).
// https://www.cbsl.gov.lk/en/authorized-financial-institutions/licensed-commercial-banks
// https://www.cbsl.gov.lk/en/authorized-financial-institutions/licensed-specialised-banks
export const LICENSED_BANKS = [
  { name: "Amana Bank PLC", aliases: "Amana" },
  { name: "Bank of Ceylon", aliases: "BOC" },
  { name: "Bank of China Ltd.", aliases: "BOC China" },
  { name: "Cargills Bank PLC", aliases: "Cargills" },
  { name: "Citibank, N.A.", aliases: "Citi" },
  { name: "Commercial Bank of Ceylon PLC", aliases: "ComBank Commercial" },
  { name: "Deutsche Bank AG", aliases: "Deutsche" },
  { name: "DFCC Bank PLC", aliases: "DFCC" },
  { name: "Habib Bank Ltd.", aliases: "Habib" },
  { name: "Hatton National Bank PLC", aliases: "HNB" },
  { name: "Indian Bank", aliases: "Indian" },
  { name: "Indian Overseas Bank", aliases: "IOB" },
  { name: "MCB Bank Ltd.", aliases: "MCB Muslim Commercial" },
  { name: "National Development Bank PLC", aliases: "NDB" },
  { name: "Nations Trust Bank PLC", aliases: "NTB" },
  { name: "Pan Asia Banking Corporation PLC", aliases: "PABC Pan Asia" },
  { name: "People’s Bank", aliases: "Peoples People's" },
  { name: "Public Bank Berhad", aliases: "Public" },
  { name: "Sampath Bank PLC", aliases: "Sampath" },
  { name: "Seylan Bank PLC", aliases: "Seylan" },
  { name: "Standard Chartered Bank", aliases: "SCB" },
  { name: "State Bank of India", aliases: "SBI" },
  { name: "The Hongkong & Shanghai Banking Corporation Ltd.", aliases: "HSBC" },
  { name: "Union Bank of Colombo PLC", aliases: "Union" },
  { name: "Housing Development Finance Corporation Bank of Sri Lanka", aliases: "HDFC" },
  { name: "National Savings Bank", aliases: "NSB" },
  { name: "Pradeshiya Sanwardhana Bank", aliases: "RDB Regional Development Bank" },
  { name: "SANASA Development Bank PLC", aliases: "SDB SANASA" },
  { name: "Sri Lanka Savings Bank Ltd.", aliases: "SLSB" },
  { name: "State Mortgage and Investment Bank", aliases: "SMIB" },
] as const;

export const CUSTOM_BANKS_KEY = "customBanks";
const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/[’']/g, "");

export function mergeBankNames(names: string[]): string[] {
  const unique = new Map<string, string>(LICENSED_BANKS.map((bank) => [normalize(bank.name), bank.name]));
  for (const name of names) if (name.trim() && !unique.has(normalize(name))) unique.set(normalize(name), name.trim());
  return [...unique.values()].sort((a, b) => a.localeCompare(b));
}

export function readCustomBanks(value?: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch { return []; }
}

export function searchBankNames(query: string, custom: string[] = []): string[] {
  const search = normalize(query);
  return mergeBankNames(custom).filter((name) => {
    const aliases = LICENSED_BANKS.find((bank) => bank.name === name)?.aliases ?? "";
    return normalize(`${name} ${aliases}`).includes(search);
  });
}

// Called inside the payment transaction so custom names and financial records back up together.
export async function rememberBankNames(names: string[]) {
  const setting = await db.settings.get(CUSTOM_BANKS_KEY);
  const namesToSave = mergeBankNames([...readCustomBanks(setting?.value), ...names])
    .filter((name) => !LICENSED_BANKS.some((bank) => bank.name === name));
  await db.settings.put({ key: CUSTOM_BANKS_KEY, value: JSON.stringify(namesToSave) });
}