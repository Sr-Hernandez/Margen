export type Kind = "expense" | "income" | "bill" | "salary";
export interface Entry {
  dueOn?: string;
  id: string;
  kind: Kind;
  name: string;
  date: string;
  amount: number;
  category: string;
  frequency: string;
  saved: number;
  paid: boolean;
}
export interface Experience {
  animations: boolean;
  sound: boolean;
  vibration: boolean;
  celebrations: boolean;
}
export interface Data {
  planning: Planning;
  experience: Experience;
  entries: Entry[];
  profile: string;
  hidden: boolean;
  light: boolean;
  alerts: boolean;
  limit: number;
  minimum: number;
  logged: boolean;
  currency: string;
}

import type { Contribution, Protection } from "@/domain/finance";
export interface Planning {
  version: 2;
  mode: Protection["mode"];
  fixedMinimum: number;
  basisPoints: number;
  direct: number;
  groups: Record<string, string>;
  receipts: {
    incomeId: string;
    date: string;
    movement?: string;
    included?: number;
    receivedOn?: string;
  }[];
  confirmed: (Contribution & { operationId: string })[];
}
export function planningDefaults(): Planning {
  return {
    version: 2,
    mode: "COMBINED",
    fixedMinimum: 200000,
    basisPoints: 4000,
    direct: 0,
    groups: {},
    receipts: [],
    confirmed: [],
  };
}
