#!/bin/bash
# Copia su iCloud Drive i backup cifrati del database PROD creati dal workflow
# "Backup database PROD" (che su GitHub restano 7 giorni) e cancella le copie
# locali più vecchie di 30 giorni. Gira ogni giorno sul Mac via launchd: se il
# Mac resta spento qualche giorno recupera i backup mancanti alla riaccensione.
# Compatibile con il bash 3.2 di macOS. Richiede la GitHub CLI autenticata
# (`gh auth login`). Installazione: vedi installa.sh.
set -euo pipefail

REPO="${CANTIVO_BACKUP_REPO:-alcoste67/presenze-app}"
DEST="${CANTIVO_BACKUP_DIR:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/Cantivo Backup}"
GIORNI_CONSERVAZIONE=30
# Mai scendere sotto questo numero di copie, anche se più vecchie di 30 giorni
# (es. Mac rimasto spento a lungo o backup su GitHub falliti).
COPIE_MINIME=3
PREFISSO="cantivo-prod-"

# launchd parte con un PATH minimo: Homebrew su Apple Silicon e su Intel.
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

notifica() {
  if command -v osascript >/dev/null 2>&1; then
    osascript -e "display notification \"$1\" with title \"Backup Cantivo\"" >/dev/null 2>&1 || true
  fi
}

errore() {
  log "ERRORE: $1"
  notifica "$1"
  exit 1
}

data_limite() {
  date -v-"${GIORNI_CONSERVAZIONE}"d +%Y-%m-%d 2>/dev/null \
    || date -d "${GIORNI_CONSERVAZIONE} days ago" +%Y-%m-%d
}

command -v gh >/dev/null 2>&1 || errore "GitHub CLI (gh) non trovata: installala con 'brew install gh'"
gh auth status >/dev/null 2>&1 || errore "GitHub CLI non autenticata: esegui 'gh auth login'"
mkdir -p "$DEST" || errore "Impossibile creare la cartella $DEST"

log "Inizio: repo $REPO, cartella $DEST"

# Backup disponibili su GitHub: "nome id_run" per ogni artifact non scaduto.
elenco=$(gh api "repos/$REPO/actions/artifacts?per_page=100" --paginate \
  --jq ".artifacts[] | select(.expired == false and (.name | startswith(\"$PREFISSO\"))) | \"\(.name) \(.workflow_run.id)\"") \
  || errore "Impossibile leggere l'elenco dei backup da GitHub"

scaricati=0
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT

while read -r nome run_id; do
  [ -n "$nome" ] || continue
  finale="$DEST/$nome.tar.gz.gpg"
  [ -f "$finale" ] && continue

  rm -rf "${temp:?}/$nome"
  # </dev/null: gh non deve leggere le righe successive dell'elenco.
  gh run download "$run_id" --repo "$REPO" --name "$nome" --dir "$temp/$nome" </dev/null \
    || errore "Download di $nome non riuscito"

  scaricato="$temp/$nome/$nome.tar.gz.gpg"
  [ -s "$scaricato" ] || errore "$nome: file mancante o vuoto nell'artifact"
  # Deve essere un archivio cifrato GPG simmetrico, non un file qualsiasi.
  file -b "$scaricato" | grep -qi "PGP symmetric key encrypted" \
    || errore "$nome: il file non è un archivio cifrato valido"

  # Prima in una cartella temporanea, poi spostato: su iCloud non finiscono file a metà.
  mv "$scaricato" "$finale"
  scaricati=$((scaricati + 1))
  log "Scaricato $nome ($(du -h "$finale" | cut -f1))"
done <<< "$elenco"

# Rotazione: la data è nel nome (cantivo-prod-AAAA-MM-GG_HHMM.tar.gz.gpg), più
# affidabile della data di modifica, che iCloud può cambiare.
limite=$(data_limite)
cancellati=0
copie=$(find "$DEST" -maxdepth 1 -type f -name "${PREFISSO}*.tar.gz.gpg" | sort)
totale=$(printf '%s\n' "$copie" | grep -c . || true)

while IFS= read -r percorso; do
  [ -n "$percorso" ] || continue
  [ "$((totale - cancellati))" -gt "$COPIE_MINIME" ] || break
  base=$(basename "$percorso")
  data_file=$(printf '%s' "$base" | sed -n "s/^${PREFISSO}\([0-9]\{4\}-[0-9]\{2\}-[0-9]\{2\}\)_.*/\1/p")
  [ -n "$data_file" ] || continue
  if [[ "$data_file" < "$limite" ]]; then
    rm -f "$percorso"
    cancellati=$((cancellati + 1))
    log "Cancellato $base (più vecchio di $GIORNI_CONSERVAZIONE giorni)"
  fi
done <<< "$copie"

rimasti=$(find "$DEST" -maxdepth 1 -type f -name "${PREFISSO}*.tar.gz.gpg" | grep -c . || true)
log "Fine: $scaricati scaricati, $cancellati cancellati, $rimasti copie in $DEST"
