# Deployment

Läuft als eigener Docker-Compose-Stack auf Niks Server, ohne offenen Port. Nik deployt von Hand, Befehle einzeln eingeben.
Jeder `docker compose`-Befehl braucht `--env-file .env.production`, sonst bricht Compose mit „required variable … is missing“ ab.

## Einmalig im Discord Developer Portal

1. Neue Application anlegen, unter „Bot“ den Token erzeugen. Keine privilegierten Intents einschalten.
2. Bot einladen über OAuth2 → URL Generator mit den Scopes `bot` und `applications.commands`. Rechte: Kanäle ansehen und Nachrichten senden. Mehr braucht der Bot nicht, auch das Ändern und Löschen der eigenen Panel-Nachricht geht damit.
3. Auf dem Clan-Server Entwicklermodus einschalten und diese IDs kopieren: Server, Rolle der Leitung (`ADMIN_ROLE_ID`), Rolle der Mitglieder (`MEMBER_ROLE_ID`).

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

1. `/clan settlements` und über „Settlements verwalten“ die Namen eintragen (eins pro Zeile).
2. `/clan bestand` und über „Items verwalten“ die Items eintragen, z. B. `Decoder | 10` (nach dem `|` das Soll, optional).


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
