// Church contact details and bank accounts: types, the fixed list of funds, and the defaults
// used until an admin saves them on the dashboard. Pure module: server and client.

import { site } from "./site";
import { AccountData } from "@/components/data/Data";

export const FUNDS = [
  { key: "titheAndOffering", title: "Tithes & Offerings", body: "Honour the Lord with your substance and the firstfruits of your increase." },
  { key: "building", title: "Building Fund", body: "Partner with us as we build a house for God's people." },
  { key: "welfare", title: "Welfare", body: "Care for members and neighbours in need." },
  { key: "mission", title: "Missions", body: "Take the Gospel beyond our walls." },
  { key: "youth", title: "Youth", body: "Invest in the next generation." },
] as const;
export type FundKey = (typeof FUNDS)[number]["key"];
export const FUND_KEYS = FUNDS.map((f) => f.key) as [FundKey, ...FundKey[]];

export type BankAccountData = { fund: FundKey; label: string; bank: string; accountName: string; accountNumber: string };
export type ChurchDetailsData = { address: string; phones: string[]; email: string; bankAccounts: BankAccountData[] };

// The old code's placeholder number: never shown, so nobody transfers to a wrong account.
const PLACEHOLDER = "1234567890";

export const DEFAULT_CHURCH_DETAILS: ChurchDetailsData = {
  address: site.address,
  phones: [...site.phones],
  email: site.email,
  bankAccounts: FUNDS.flatMap((f) =>
    AccountData[f.key]
      .map((a) => ({ fund: f.key, label: a.type, bank: a.bank, accountName: a.accountName, accountNumber: String(a.accountNumber) }))
      .filter((a) => a.accountNumber !== PLACEHOLDER)
  ),
};
