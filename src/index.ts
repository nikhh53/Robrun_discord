import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { ClanBot } from "./bot.js";
import { loadConfig } from "./config.js";
import { Store } from "./store.js";

const config = loadConfig();
mkdirSync(dirname(config.databasePath), { recursive: true });
const store = new Store(config.databasePath);
const bot = new ClanBot(config, store);
process.on("unhandledRejection", (reason) => console.error("Unbehandelter Fehler", reason));

const shutdown = async () => {
  await bot.stop();
  store.close();
  process.exit(0);
};
process.once("SIGTERM", () => void shutdown());
process.once("SIGINT", () => void shutdown());

await bot.start();
