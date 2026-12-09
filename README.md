# Rob-Run-Clanbot

Discord-Bot für den Rob-Run-Clan (inoffiziell, nicht mit dem Entwickler des Spiels verbunden).

- **Settlements:** Distrikte mit Stufe (1-3). Jeder wählt seinen Distrikt und trägt die Platznummer ein (z. B. Highlands #23).
- **Bestand:** Eine manuelle Liste, z. B. wie viele Decoder zum Raiden jeder hat, mit Summe und optionalem Soll.

- **Beitritt:** Neue Leute bekommen die Rolle Gast, die Leitung wird in #leitung gefragt, ob sie Mitglied werden.
- **Info:** Wer was lagert, Plan der nächsten 7 Tage und Hinweise der Leitung.

Alles sind Components-v2-Panels in einem Kanal. Die Leitung legt sie mit `/clan settlements`, `/clan bestand` und `/clan info` an und pflegt die Listen über die Knöpfe im Panel.

Technik: TypeScript, discord.js, `node:sqlite`, Docker Compose. Keine privilegierten Intents, keine laufenden Kosten.

```bash
npm install
cp .env.example .env   # Werte eintragen, .env nie committen
npm run check
npm test
```

Betrieb: [docs/DEPLOY.md](docs/DEPLOY.md).
