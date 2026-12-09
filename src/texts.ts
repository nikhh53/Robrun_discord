import { ContainerBuilder, MessageFlags, TextDisplayBuilder } from "discord.js";

const ACCENT = 0x2f9e6b;

function message(content: string) {
  return {
    components: [new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents(new TextDisplayBuilder().setContent(content))],
    flags: MessageFlags.IsComponentsV2 as const,
    allowedMentions: { parse: [] as [] }
  };
}

export const welcomeMessage = () => message([
  "## 👋 Willkommen im Clan",
  "Schön, dass du da bist. Das hier ist unser Platz zum Absprechen von Runs, Lager und Plänen.",
  "",
  "**So geht es los**",
  "- Neu hier? Du bist erstmal **Gast**. Die Leitung schaltet dich als **Mitglied** frei.",
  "- Lies bitte kurz die Regeln in #regeln.",
  "- Als Mitglied siehst du in **#info** den Plan und wer was lagert, in **#settlements** trägst du deinen Distrikt und deine Platznummer ein, in **#bestand** was du lagerst.",
  "",
  "-# Inoffizieller Clan, nicht mit dem Entwickler von Rob Run verbunden."
].join("\n"));

export const rulesMessage = () => message([
  "## 📜 Regeln",
  "1. Respekt: keine Beleidigungen, keine Hetze.",
  "2. Kein Cheaten, keine Exploits, keine Weitergabe von Accounts.",
  "3. Keine Werbung und kein Spam.",
  "4. Private Daten anderer nicht ohne Ok teilen.",
  "5. Bei Streit entscheidet die Leitung.",
  "6. Zusagen für Runs gelten: wer nicht kann, sagt rechtzeitig ab.",
  "",
  "-# Verstöße kann die Leitung mit Timeout oder Ausschluss ahnden."
].join("\n"));
