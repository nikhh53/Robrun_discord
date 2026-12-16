# Deployment

Läuft als eigener Docker-Compose-Stack auf Niks Server, ohne offenen Port. Nik deployt von Hand, Befehle einzeln eingeben.
Jeder `docker compose`-Befehl braucht `--env-file .env.production`, sonst bricht Compose mit „required variable … is missing“ ab.

## Einmalig im Discord Developer Portal

1. Neue Application anlegen, unter „Bot“ den Token erzeugen. Unter „Privileged Gateway Intents“ nur **Server Members Intent** einschalten (für die Beitritts-Meldung), sonst nichts.
2. Bot einladen über OAuth2 → URL Generator mit den Scopes `bot` und `applications.commands`. Rechte: Kanäle ansehen, Nachrichten senden und **Rollen verwalten**. Die Bot-Rolle muss in der Rollenliste über Mitglied und Gast stehen, aber unter Leitung. Mitglied und Gast dürfen keine Team-Rechte haben, sonst vergibt der Bot sie nicht.
3. Auf dem Clan-Server Entwicklermodus einschalten und diese IDs kopieren: Server, Rolle der Leitung (`ADMIN_ROLE_ID`), Rolle der Mitglieder (`MEMBER_ROLE_ID`), Rolle Gast (`GUEST_ROLE_ID`), den Leitungs-Kanal (`LEADERSHIP_CHANNEL_ID`) und `#willkommen` (`WELCOME_CHANNEL_ID`).

## Erstes Mal

```bash
cd ~
git clone https://github.com/nikhh53/Robrun_discord.git
cd Robrun_discord
cp .env.production.example .env.production
nano .env.production   # Token, Application ID, Server-ID und beide Rollen-IDs eintragen
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production logs -f bot
```

Im Log muss `Angemeldet als …` stehen. Danach auf dem Clan-Server in den passenden Kanälen ausführen:

1. `/clan settlements` und über „Settlements verwalten“ die Namen eintragen mit Stufe (`Highlands | 3`, eins pro Zeile). Die Liste ist mit den Distrikten der Karte vorbelegt.
2. `/clan bestand` und über „Items verwalten“ die Items eintragen, z. B. `Decoder | 10` (nach dem `|` das Soll, optional).
3. `/clan info`, dann über „Plan verwalten“ den Plan (`10.12. 20:00 | Raid`) und über „Hinweise bearbeiten“ einen Freitext. Der Plan zeigt die nächsten 7 Tage, vergangene Einträge entfallen von selbst.


## Neue Mitglieder

Wer dem Server beitritt, bekommt automatisch die Gast-Rolle. Im Leitungs-Kanal fragt der Bot „Ist die Person Mitglied im Clan?“. Nur die Leitung kann antworten: **Ja** gibt die Rolle Mitglied (Gast entfällt) und der Bot begrüßt in `#willkommen`, **Nein** lässt die Person Gast. Die Knöpfe funktionieren auch nach einem Neustart.

## Update

```bash
cd ~/Robrun_discord
git pull
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## Daten

Alles liegt in der SQLite-Datei im Volume `robrun-discord-prod_clanbot_data`. Sicherung:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production cp bot:/data/clanbot.db ./clanbot-$(date +%F).db
```
