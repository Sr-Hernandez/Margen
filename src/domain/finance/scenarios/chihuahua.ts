import type { ProjectionInput } from "../models";
export const scenario: ProjectionInput = {
  from: "2027-01-08",
  to: "2027-02-28",
  openingBalance: 0,
  incomes: [
    {
      id: "salary",
      name: "Sueldo",
      amount: 550000,
      schedule: { unit: "week", anchor: "2027-01-08" },
    },
  ],
  changes: [{ incomeId: "salary", date: "2027-01-08", status: "received" }],
  obligations: [
    {
      id: "rent",
      name: "Renta",
      amount: 300000,
      schedule: { unit: "month", anchor: "2027-01-01" },
    },
    {
      id: "internet",
      name: "Internet",
      amount: 57000,
      schedule: { unit: "month", anchor: "2027-01-17" },
      window: { endDay: 21 },
    },
    {
      id: "power",
      name: "Electricidad",
      amount: 100000,
      estimated: true,
      schedule: null,
      weeklyAmount: 12500,
      intervalMonths: 2,
    },
    {
      id: "gas",
      name: "Gas",
      amount: 20000,
      schedule: {
        unit: "explicit",
        anchor: "2027-01-16",
        events: ["2027-01-30", "2027-02-13", "2027-02-27"],
      },
    },
    {
      id: "water",
      name: "Agua",
      amount: 300000,
      schedule: null,
      estimated: true,
    },
  ],
  payments: [
    {
      id: "january-rent",
      occurrenceId: "rent@2027-01-01",
      amount: 300000,
      date: "2027-01-01",
    },
  ],
  expenses: [
    {
      id: "fuel",
      name: "Gasolina",
      amount: 50000,
      schedule: { unit: "week", anchor: "2027-01-08" },
    },
  ],
};
