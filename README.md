# Rob-Run-Clanbot

Discord-Bot für den Rob-Run-Clan (inoffiziell, nicht mit dem Entwickler des Spiels verbunden).

- **Settlements:** Jeder wählt per Menü, in welchem Settlement er ist. Das Panel zeigt, wer wo ist.
- **Bestand:** Eine manuelle Liste, z. B. wie viele Decoder zum Raiden jeder hat, mit Summe und optionalem Soll.

Beides sind Components-v2-Panels in einem Kanal. Die Leitung legt sie mit `/clan settlements` und `/clan bestand` an und pflegt die Listen über den Knopf im Panel.

Technik: TypeScript, discord.js, `node:sqlite`, Docker Compose. Keine privilegierten Intents, keine laufenden Kosten.

```bash
npm install
cp .env.example .env   # Werte eintragen, .env nie committen
npm run check
npm test
```

Betrieb: [docs/DEPLOY.md](docs/DEPLOY.md).
