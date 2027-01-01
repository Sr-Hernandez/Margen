export type Kind = "expense" | "income" | "bill" | "salary";
export interface Entry {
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
