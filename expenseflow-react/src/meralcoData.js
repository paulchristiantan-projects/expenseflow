// Meralco billing history seed data.
// Imported by BillMonitor (for chart/history) and ApplianceCalculator (for default rate).

export const MERALCO_SEED = [
  { date: "2023-10-23", consumption: 800,  rate: 13.03, amount: 10427.01 },
  { date: "2023-11-23", consumption: 622,  rate: 13.26, amount: 8247.01  },
  { date: "2023-12-23", consumption: 703,  rate: 12.44, amount: 8762.15  },
  { date: "2024-01-24", consumption: 709,  rate: 12.51, amount: 8871.66  },
  { date: "2024-02-23", consumption: 489,  rate: 13.13, amount: 6421.22  },
  { date: "2024-03-23", consumption: 608,  rate: 13.14, amount: 7991.99  },
  { date: "2024-04-23", consumption: 489,  rate: 12.16, amount: 9596.49  },
  { date: "2024-05-24", consumption: 831,  rate: 12.63, amount: 10494.45 },
  { date: "2024-06-30", consumption: 805,  rate: 10.66, amount: 8581.12  },
  { date: "2024-07-26", consumption: 637,  rate: 12.80, amount: 8155.82  },
  { date: "2024-08-13", consumption: 639,  rate: 12.84, amount: 8202.34  },
  { date: "2024-09-23", consumption: 691,  rate: 12.99, amount: 8978.90  },
  { date: "2024-10-25", consumption: 597,  rate: 12.63, amount: 7542.43  },
  { date: "2024-11-24", consumption: 538,  rate: 13.06, amount: 7027.76  },
  { date: "2024-12-24", consumption: 502,  rate: 13.17, amount: 6661.88  },
  { date: "2025-01-24", consumption: 452,  rate: 12.92, amount: 5841.00  },
  { date: "2025-02-23", consumption: 525,  rate: 13.23, amount: 6947.61  },
  { date: "2025-03-23", consumption: 518,  rate: 13.50, amount: 6992.22  },
  { date: "2025-04-24", consumption: 646,  rate: 14.21, amount: 9182.01  },
  { date: "2025-05-25", consumption: 670,  rate: 13.46, amount: 9020.70  },
  { date: "2025-06-25", consumption: 692,  rate: 13.36, amount: 9243.56  },
  { date: "2025-07-25", consumption: 626,  rate: 13.84, amount: 8666.83  },
  { date: "2025-08-23", consumption: 580,  rate: 14.48, amount: 8396.02  },
  { date: "2025-09-24", consumption: 543,  rate: 14.29, amount: 7761.18  },
  { date: "2025-10-25", consumption: 537,  rate: 14.53, amount: 7801.07  },
  { date: "2025-11-23", consumption: 650,  rate: 14.67, amount: 9539.65  },
  { date: "2025-12-24", consumption: 528,  rate: 14.32, amount: 7562.89  },
  { date: "2026-01-23", consumption: 517,  rate: 14.12, amount: 7302.54  },
  { date: "2026-02-22", consumption: 483,  rate: 14.39, amount: 6948.82  },
  { date: "2026-03-24", consumption: 568,  rate: 15.02, amount: 8533.29  },
  { date: "2026-04-25", consumption: 697,  rate: 15.56, amount: 10843.27 },
  { date: "2026-05-27", consumption: 766,  rate: 15.55, amount: 10327.18 },
  { date: "2026-06-24", consumption: 828,  rate: 15.70, amount: 12927.51 },
  { date: "2026-07-25", consumption: 661,  rate: 16.06, amount: 10587.05 },
  { date: "2026-08-23", consumption: 571,  rate: 15.99, amount: 9132.18  },
  { date: "2026-09-26", consumption: 453,  rate: 15.96, amount: 7231.56  },
  { date: "2026-10-27", consumption: 607,  rate: 16.27, amount: 9876.04  },
  { date: "2026-11-26", consumption: 655,  rate: 16.76, amount: 10978.81 },
  { date: "2026-12-26", consumption: 489,  rate: 16.82, amount: 8222.13  },
];

/** Latest ₱/kWh rate from seed — sorted descending by date. */
export const SEED_LATEST_RATE = [...MERALCO_SEED]
  .sort((a, b) => b.date.localeCompare(a.date))[0].rate;
