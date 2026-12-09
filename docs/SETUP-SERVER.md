# Server-Struktur einmalig anlegen

`dist/setup.js` legt Rollen, Kategorien, Kanäle und Rechte an, die es noch nicht gibt. Vorhandenes (Rollen mit den IDs aus `.env.production` oder gleichem Namen, Kanäle gleichen Namens) bleibt unangetastet. Mehrfaches Starten ist ungefährlich. Bei Kanälen, die es schon gibt, ergänzt ein erneuter Lauf nur ein leeres Thema, nimmt der Leitung in den Bot-Kanälen das Schreibrecht weg und gleicht die Willkommens- und Regel-Nachricht an den Text im Code an.

## Was entsteht

- **Rollen:** Leitung (Nachrichten verwalten, Timeout, Events, Einladungen), Mitglied, Gast, Clan-Updates (erwähnbar, ohne Rechte). Keine Rolle bekommt Admin-, Kick-, Ban- oder @everyone-Recht. Vergeben wird nichts: die Rollen verteilst du von Hand.
- **START** (Gast, Mitglied, Leitung sehen, nur die Leitung schreibt): #willkommen, #regeln, #ankuendigungen
- **CLAN** (Mitglied, Leitung): #info, #settlements, #bestand (nur lesen, hier stehen die Bot-Panels), #allgemein (auch für Gäste), #run-planung, #beute-und-ziele, #tipps-und-routen, #screenshots-clips, #offtopic
- **SPRACHE** (Mitglied, Leitung): Lobby (auch für Gäste), Run-Gruppe 1, Run-Gruppe 2, AFK
- **LEITUNG** (nur Leitung): #leitung, #mod-log
- **Inhalte:** In #willkommen und #regeln steht je eine Nachricht (Texte in `src/texts.ts`), in #settlements, #bestand und #info je das Panel. Die Settlements sind mit den Distrikten der Karte vorbelegt, Items und Plan trägt die Leitung selbst ein. Gepostet wird nur, was noch nicht gepostet wurde. Der Bot kennt die Panels danach und aktualisiert sie selbst, `/clan settlements`, `/clan bestand` und `/clan info` sind nur noch zum Neuanlegen nötig.
- **Nur der Bot schreibt** in #willkommen, #regeln, #info, #settlements und #bestand, auch die Leitung nicht, und dort sind keine Threads möglich. Ankündigungen der Leitung gehören in #ankuendigungen, Hinweise in die Hinweis-Karte von #info.
- Jeder Textkanal hat ein Thema in einer Zeile, #willkommen listet alle Kanäle mit diesem Thema (Quelle: `src/structure.ts`).
- **Optik:** Kanäle und Kategorien mit Emoji und Trennstrich (z. B. `📜｜regeln`), Rollen in Graustufen, #willkommen und #regeln als Karten mit Banner (`assets/`, Schwarz-Weiß mit N-Logo, Quelle der Entwürfe liegt nicht im Repo), Server-Icon, wenn noch keins gesetzt ist. Bestehende Kanäle werden nur umbenannt, wenn sie noch den alten Namen tragen, Rollen nur gefärbt, wenn sie keine Farbe haben.
- **Beitritte:** Das Skript merkt sich #leitung als Kanal für die Beitrittsfrage. Neue Leute bekommen die Rolle aus `GUEST_ROLE_ID`, die Leitung wird mit „Ja, Mitglied“ oder „Nein“ gefragt (siehe `docs/DEPLOY.md` für Intent und Rechte).
- Server: Verifizierung auf „mittel“, Benachrichtigungen auf „nur @Erwähnungen“.

Wer den Server besitzt (du), darf immer alles.

## Ablauf

1. Bot kurz mit mehr Rechten einladen (Rechte dürfen nur vergeben werden, wenn der Bot sie selbst hat). Link mit deiner Application ID:
   `https://discord.com/oauth2/authorize?client_id=DEINE_APPLICATION_ID&scope=bot%20applications.commands&permissions=1108370009137`
2. In Discord die Bot-Rolle (Server-Einstellungen, Rollen) ganz nach oben ziehen, direkt unter dich.
3. Erst ein Probelauf, der nichts ändert:
   ```bash
   cd ~/Robrun_discord
   git pull
   docker compose -f docker-compose.prod.yml --env-file .env.production build bot
   docker compose -f docker-compose.prod.yml --env-file .env.production run --rm bot node dist/setup.js --dry
   ```
4. Wenn die Liste passt, echt ausführen:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production run --rm bot node dist/setup.js
   ```
   Am Ende stehen `ADMIN_ROLE_ID` (Leitung), `MEMBER_ROLE_ID` (Mitglied) und `GUEST_ROLE_ID` (Gast). Weichen sie von der `.env.production` ab, dort eintragen und den Bot neu starten.
5. Rechte zurücknehmen: In den Server-Einstellungen bei der Bot-Rolle nur „Kanäle ansehen“, „Nachrichten senden“ und „Rollen verwalten“ lassen (für Gast und Mitglied), alles andere ausschalten.
6. Dich und die Offiziere von Hand in die Rolle Leitung setzen, Mitglieder in die Rolle Mitglied. Die Panels stehen schon, Items über „Items verwalten“ im Bestands-Panel anlegen.
