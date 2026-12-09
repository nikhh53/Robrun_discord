# Regeln für KI-Unterstützung im Rob-Run-Clanbot

Privates Projekt von Nik für seinen Rob-Run-Clan, nicht Teil von NQ Development und nicht Teil von RobCrew (kein gemeinsamer Code).
Es läuft aber auf Niks NQ-Server, deshalb gelten dieselben Arbeitsregeln wie in `NQDevelopment/nq_bot`:

- Entwicklung nur im Repository, Änderungen per Pull Request gegen `main`.
- Auf dem Server wird nichts direkt bearbeitet. Deployment macht Nik von Hand nach `docs/DEPLOY.md`, nie Claude.
- `.env.production` enthält den Bot-Token: niemals lesen, ausgeben oder committen. Das Repository ist öffentlich.
- Nach Änderungen mindestens `npm run check` und `npm test` ausführen.
- Keine neuen Abhängigkeiten und keine laufenden Kosten ohne Absprache. Die Datenbank ist das eingebaute `node:sqlite`.

Eigene Regeln:

- Oberfläche in Discord über Components v2 (Buttons, Menüs, Modals), Texte auf Deutsch.
- Der Bot liest keine Nachrichteninhalte. Einziger privilegierter Intent ist „Server Members“, nur für Beitritte (Gast-Rolle und Frage an die Leitung). Der Message-Content-Intent bleibt aus. Pings nie an `@everyone`, Mentions in Bot-Nachrichten ohne Benachrichtigung (`allowedMentions: { parse: [] }`).
- Rechte prüft immer der Server aus den Discord-Rollen (`ADMIN_ROLE_ID`, `MEMBER_ROLE_ID`). Jeder ändert nur seine eigenen Mengen und sein eigenes Settlement, für andere trägt nur die Leitung Mengen ein, Listen verwaltet nur die Leitung.
- Der Bot vergibt nur die Rollen Gast (beim Beitritt) und Mitglied (wenn die Leitung auf der Karte „Ja“ drückt), nie Leitung oder andere Team-Rechte. Alles andere wird von Hand eingetragen, nichts wird aus dem Spiel ausgelesen.
- Discord-IDs nur mit Löschfrist: Wer den Server verlässt, wird vergessen (`forgetLeavers` in `src/bot.ts`).
- Rollen- und Kanal-IDs kommen aus der Konfiguration, nie fest in den Code.
