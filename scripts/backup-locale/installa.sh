#!/bin/bash
# Installa sul Mac la copia giornaliera dei backup PROD su iCloud Drive.
# Non serve avere il repo sul Mac: dal Terminale basta
#   gh api repos/alcoste67/presenze-app/contents/scripts/backup-locale/installa.sh \
#     -H "Accept: application/vnd.github.raw" > /tmp/installa-cantivo.sh \
#     && bash /tmp/installa-cantivo.sh
# (con "&&" l'installatore parte solo se il download è riuscito)
# Prerequisiti: Homebrew, `brew install gh`, `gh auth login`.
# Disinstallare:
#   launchctl bootout "gui/$(id -u)/it.cantivo.backup-locale"
#   rm ~/Library/LaunchAgents/it.cantivo.backup-locale.plist
set -euo pipefail

REPO="alcoste67/presenze-app"
ETICHETTA="it.cantivo.backup-locale"
CARTELLA_SCRIPT="$HOME/Library/Application Support/Cantivo"
SCRIPT="$CARTELLA_SCRIPT/scarica-backup.sh"
PLIST="$HOME/Library/LaunchAgents/$ETICHETTA.plist"
LOG="$HOME/Library/Logs/cantivo-backup.log"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

[ "$(uname)" = "Darwin" ] || { echo "Questo installatore è per macOS."; exit 1; }
command -v gh >/dev/null 2>&1 || { echo "Manca la GitHub CLI: esegui 'brew install gh' e riprova."; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "GitHub CLI non autenticata: esegui 'gh auth login' e riprova."; exit 1; }

mkdir -p "$CARTELLA_SCRIPT" "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"

echo "Scarico lo script da GitHub..."
gh api "repos/$REPO/contents/scripts/backup-locale/scarica-backup.sh" \
  -H "Accept: application/vnd.github.raw" > "$SCRIPT.nuovo"
head -1 "$SCRIPT.nuovo" | grep -q '^#!/bin/bash' || { echo "Download dello script non valido."; rm -f "$SCRIPT.nuovo"; exit 1; }
mv "$SCRIPT.nuovo" "$SCRIPT"
chmod 755 "$SCRIPT"

# Ogni giorno alle 12:07 e a ogni accesso: se a quell'ora il Mac dormiva, macOS
# lo lancia al risveglio; se era spento, al login successivo.
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>$ETICHETTA</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>$SCRIPT</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>12</integer>
    <key>Minute</key>
    <integer>7</integer>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>StandardOutPath</key>
  <string>$LOG</string>
  <key>StandardErrorPath</key>
  <string>$LOG</string>
</dict>
</plist>
PLIST
plutil -lint "$PLIST" >/dev/null

launchctl bootout "gui/$(id -u)/$ETICHETTA" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"

echo "Installato. Primo giro in corso (può richiedere qualche minuto)..."
sleep 20
echo "----- ultime righe del log ($LOG) -----"
tail -n 15 "$LOG" 2>/dev/null || echo "(log non ancora creato: controlla tra poco con: tail -n 20 \"$LOG\")"
