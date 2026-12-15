// Fictional Czech banking data for SQL Lab. All names, account numbers and amounts are invented.
// Conventions (also shown in the UI schema panel, see schema.json):
// - amounts and balances are whole Czech crowns (Kč), always positive
// - transactions.type tells the direction: deposit (vklad), payment (platba), withdrawal (výběr)
// - dates are ISO text YYYY-MM-DD
// - transactions 45 and 46 are intentionally ORPHANED (their account_id does not exist in
//   accounts). They exist only for exercise 14; exercises 1-13 must not be affected by them
//   (verified in tests/lib/labs/sql/exercises.test.ts).

export const SCHEMA_SQL = `
CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  account_number TEXT NOT NULL,
  account_type TEXT NOT NULL,
  balance INTEGER NOT NULL,
  opened_at TEXT NOT NULL
);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  account_id INTEGER NOT NULL,
  booked_at TEXT NOT NULL,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL,
  note TEXT
);
`;

export const ORPHAN_TRANSACTION_IDS = [45, 46] as const;

export const SEED_SQL = `
INSERT INTO customers (id, name, city, joined_at) VALUES
  (1, 'Jan Novák', 'Ostrava', '2019-03-12'),
  (2, 'Petra Svobodová', 'Praha', '2020-07-01'),
  (3, 'Martin Dvořák', 'Brno', '2018-11-23'),
  (4, 'Eva Černá', 'Olomouc', '2021-02-15'),
  (5, 'Tomáš Procházka', 'Opava', '2022-05-09'),
  (6, 'Lenka Králová', 'Ostrava', '2017-09-30'),
  (7, 'Pavel Veselý', 'Plzeň', '2023-01-18'),
  (8, 'Jana Horáková', 'Praha', '2020-12-05'),
  (9, 'Ondřej Marek', 'Brno', '2024-04-22'),
  (10, 'Kateřina Pospíšilová', 'Zlín', '2019-08-14'),
  (11, 'Radek Fiala', 'Opava', '2025-02-03'),
  (12, 'Michaela Sedláčková', 'Olomouc', '2025-06-17');

INSERT INTO accounts (id, customer_id, account_number, account_type, balance, opened_at) VALUES
  (1, 1, '2000010001/9999', 'current', 24500, '2019-03-12'),
  (2, 1, '2000010002/9999', 'savings', 180000, '2019-04-02'),
  (3, 2, '2000020001/9999', 'current', 56800, '2020-07-01'),
  (4, 3, '2000030001/9999', 'current', 12300, '2018-11-23'),
  (5, 3, '2000030002/9999', 'savings', 95000, '2019-01-10'),
  (6, 3, '2000030003/9999', 'current', 4100, '2022-06-01'),
  (7, 4, '2000040001/9999', 'current', 31200, '2021-02-15'),
  (8, 5, '2000050001/9999', 'current', 8700, '2022-05-09'),
  (9, 6, '2000060001/9999', 'current', 67400, '2017-09-30'),
  (10, 6, '2000060002/9999', 'savings', 250000, '2018-02-20'),
  (11, 7, '2000070001/9999', 'current', 1500, '2023-01-18'),
  (12, 8, '2000080001/9999', 'current', 43900, '2020-12-05'),
  (13, 8, '2000080002/9999', 'savings', 120000, '2021-03-14'),
  (14, 9, '2000090001/9999', 'current', 9900, '2024-04-22'),
  (15, 10, '2000100001/9999', 'current', 22800, '2019-08-14');

INSERT INTO transactions (id, account_id, booked_at, amount, type, note) VALUES
  (1, 1, '2026-02-27', 32000, 'deposit', 'Mzda'),
  (2, 3, '2026-02-26', 41000, 'deposit', 'Mzda'),
  (3, 9, '2026-02-28', 3500, 'payment', 'Energie'),
  (4, 12, '2026-02-25', 2000, 'withdrawal', NULL),
  (5, 1, '2026-03-01', 1200, 'payment', 'Potraviny'),
  (6, 1, '2026-03-03', 12500, 'payment', 'Nájem'),
  (7, 3, '2026-03-03', 899, 'payment', 'Předplatné'),
  (8, 3, '2026-03-05', 7300, 'payment', 'Elektronika'),
  (9, 4, '2026-03-06', 450, 'payment', 'Potraviny'),
  (10, 7, '2026-03-07', 15800, 'payment', 'Dovolená'),
  (11, 9, '2026-03-08', 3200, 'payment', 'Energie'),
  (12, 12, '2026-03-09', 6100, 'payment', 'Servis auta'),
  (13, 14, '2026-03-10', 780, 'payment', 'Potraviny'),
  (14, 15, '2026-03-11', 5200, 'payment', 'Nábytek'),
  (15, 1, '2026-03-14', 2300, 'payment', 'Restaurace'),
  (16, 3, '2026-03-15', 1450, 'payment', 'Potraviny'),
  (17, 8, '2026-03-16', 9800, 'payment', 'Pojištění'),
  (18, 9, '2026-03-18', 18900, 'payment', 'Nájem'),
  (19, 12, '2026-03-19', 2750, 'payment', 'Oblečení'),
  (20, 7, '2026-03-20', 640, 'payment', 'Potraviny'),
  (21, 4, '2026-03-21', 5000, 'payment', 'Poplatky'),
  (22, 15, '2026-03-22', 1900, 'payment', 'Potraviny'),
  (23, 8, '2026-03-25', 4300, 'payment', 'Servis'),
  (24, 14, '2026-03-28', 3350, 'payment', 'Telefon'),
  (25, 1, '2026-03-04', 3000, 'withdrawal', NULL),
  (26, 3, '2026-03-12', 5000, 'withdrawal', NULL),
  (27, 7, '2026-03-13', 2000, 'withdrawal', NULL),
  (28, 9, '2026-03-17', 8000, 'withdrawal', NULL),
  (29, 9, '2026-03-26', 6000, 'withdrawal', NULL),
  (30, 12, '2026-03-27', 4000, 'withdrawal', NULL),
  (31, 3, '2026-03-29', 7000, 'withdrawal', NULL),
  (32, 4, '2026-03-30', 1000, 'withdrawal', NULL),
  (33, 15, '2026-03-31', 3000, 'withdrawal', NULL),
  (34, 1, '2026-03-25', 32000, 'deposit', 'Mzda'),
  (35, 3, '2026-03-25', 41000, 'deposit', 'Mzda'),
  (36, 7, '2026-03-25', 28000, 'deposit', 'Mzda'),
  (37, 9, '2026-03-25', 39000, 'deposit', 'Mzda'),
  (38, 12, '2026-03-25', 36000, 'deposit', 'Mzda'),
  (39, 15, '2026-03-25', 25500, 'deposit', 'Mzda'),
  (40, 2, '2026-03-10', 50000, 'deposit', 'Převod z běžného účtu'),
  (41, 10, '2026-03-10', 100000, 'deposit', 'Převod z běžného účtu'),
  (42, 1, '2026-04-02', 2100, 'payment', 'Potraviny'),
  (43, 3, '2026-04-03', 9500, 'payment', 'Elektronika'),
  (44, 9, '2026-04-05', 2500, 'withdrawal', NULL),
  (45, 999, '2026-01-05', 250, 'payment', 'Neznámý účet'),
  (46, 998, '2026-01-12', 480, 'payment', NULL);
`;
