import { DatabaseSync } from "node:sqlite";
import type { ItemInput } from "./lists.js";

export interface Settlement {
  id: number;
  name: string;
}

export interface Item {
  id: number;
  name: string;
  target: number | null;
}

export interface Holding {
  itemId: number;
  userId: string;
  amount: number;
}

export interface Residence {
  userId: string;
  settlementId: number;
}

export type PanelKind = "settlements" | "bestand";
export type SettingKey = `${PanelKind}_channel_id` | `${PanelKind}_message_id`;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS settlements (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    position INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS residences (
    user_id TEXT PRIMARY KEY,
    settlement_id INTEGER NOT NULL REFERENCES settlements (id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    target INTEGER,
    position INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS holdings (
    item_id INTEGER NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    PRIMARY KEY (item_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

export class Store {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec("PRAGMA foreign_keys = ON");
    this.db.exec(SCHEMA);
  }

  settlements(): Settlement[] {
    return this.db.prepare("SELECT id, name FROM settlements ORDER BY position").all() as unknown as Settlement[];
  }

  /** Gleicht die Liste mit den Namen ab: Bekannte bleiben samt Mitgliedern, neue kommen dazu, fehlende fallen weg. */
  syncSettlements(names: string[]): void {
    this.transaction(() => {
      const kept: number[] = [];
      names.forEach((name, position) => {
        const row = this.db.prepare("SELECT id FROM settlements WHERE name = ?").get(name);
        if (row) {
          this.db.prepare("UPDATE settlements SET name = ?, position = ? WHERE id = ?").run(name, position, row.id as number);
          kept.push(row.id as number);
        } else {
          kept.push(Number(this.db.prepare("INSERT INTO settlements (name, position) VALUES (?, ?)").run(name, position).lastInsertRowid));
        }
      });
      this.deleteExcept("settlements", kept);
    });
  }

  residences(): Residence[] {
    return this.db.prepare("SELECT user_id AS userId, settlement_id AS settlementId FROM residences").all() as unknown as Residence[];
  }

  /** Setzt das Settlement einer Person; null trägt sie aus. */
  setResidence(userId: string, settlementId: number | null): void {
    if (settlementId === null) this.db.prepare("DELETE FROM residences WHERE user_id = ?").run(userId);
    else this.db.prepare("INSERT INTO residences (user_id, settlement_id) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET settlement_id = excluded.settlement_id").run(userId, settlementId);
  }

  items(): Item[] {
    return this.db.prepare("SELECT id, name, target FROM items ORDER BY position").all() as unknown as Item[];
  }

  getItem(id: number): Item | null {
    return (this.db.prepare("SELECT id, name, target FROM items WHERE id = ?").get(id) as unknown as Item | undefined) ?? null;
  }

  /** Gleicht die Liste ab: Bekannte behalten ihre Mengen, neue kommen dazu, fehlende fallen samt Mengen weg. */
  syncItems(inputs: ItemInput[]): void {
    this.transaction(() => {
      const kept: number[] = [];
      inputs.forEach((input, position) => {
        const row = this.db.prepare("SELECT id FROM items WHERE name = ?").get(input.name);
        if (row) {
          this.db.prepare("UPDATE items SET name = ?, target = ?, position = ? WHERE id = ?").run(input.name, input.target, position, row.id as number);
          kept.push(row.id as number);
        } else {
          kept.push(Number(this.db.prepare("INSERT INTO items (name, target, position) VALUES (?, ?, ?)").run(input.name, input.target, position).lastInsertRowid));
        }
      });
      this.deleteExcept("items", kept);
    });
  }

  holdings(): Holding[] {
    return this.db.prepare("SELECT item_id AS itemId, user_id AS userId, amount FROM holdings").all() as unknown as Holding[];
  }

  getAmount(itemId: number, userId: string): number {
    const row = this.db.prepare("SELECT amount FROM holdings WHERE item_id = ? AND user_id = ?").get(itemId, userId);
    return row ? Number(row.amount) : 0;
  }

  /** Setzt die Menge einer Person; 0 trägt sie aus der Liste aus. */
  setAmount(itemId: number, userId: string, amount: number): void {
    if (amount === 0) this.db.prepare("DELETE FROM holdings WHERE item_id = ? AND user_id = ?").run(itemId, userId);
    else this.db.prepare("INSERT INTO holdings (item_id, user_id, amount) VALUES (?, ?, ?) ON CONFLICT (item_id, user_id) DO UPDATE SET amount = excluded.amount").run(itemId, userId, amount);
  }

  /** Alle Discord-IDs, zu denen etwas gespeichert ist. */
  userIds(): string[] {
    const rows = this.db.prepare("SELECT user_id AS id FROM residences UNION SELECT user_id FROM holdings").all();
    return rows.map((row) => String(row.id));
  }

  /** Löscht alles zu einer Person. */
  forgetUser(userId: string): void {
    this.db.prepare("DELETE FROM residences WHERE user_id = ?").run(userId);
    this.db.prepare("DELETE FROM holdings WHERE user_id = ?").run(userId);
  }

  getSetting(key: SettingKey): string | null {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
    return row ? String(row.value) : null;
  }

  setSetting(key: SettingKey, value: string | null): void {
    if (value === null) this.db.prepare("DELETE FROM settings WHERE key = ?").run(key);
    else this.db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(key, value);
  }

  close(): void {
    this.db.close();
  }

  private deleteExcept(table: "settlements" | "items", keptIds: number[]): void {
    const marks = keptIds.map(() => "?").join(", ");
    this.db.prepare(`DELETE FROM ${table} WHERE id NOT IN (${marks})`).run(...keptIds);
  }

  private transaction(work: () => void): void {
    this.db.exec("BEGIN");
    try {
      work();
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
