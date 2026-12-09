#!/usr/bin/env bash
# Verifica che i dump del backup non siano vuoti né monchi: file presenti,
# tabelle principali nella struttura, righe nei dati. Stampa solo conteggi
# (nessun dato personale finisce nel log di GitHub).
set -euo pipefail

dir="${1:?uso: verifica-backup.sh <cartella con roles.sql schema.sql data.sql>}"
errori=0
errore() { echo "::error::$1"; errori=$((errori + 1)); }

for f in roles schema data; do
  if [ ! -s "$dir/$f.sql" ]; then errore "$f.sql mancante o vuoto"; fi
done
[ "$errori" -eq 0 ] || exit 1

# Righe di un blocco COPY (pg_dump --use-copy): dalla riga "COPY schema.tabella"
# fino al terminatore "\.".
conta_righe() {
  local schema="$1" tabella="$2"
  awk -v re="^COPY \"?${schema}\"?[.]\"?${tabella}\"? " '
    $0 ~ re { dentro = 1; trovata = 1; next }
    dentro && $0 == "\\." { dentro = 0; next }
    dentro { n++ }
    END { if (!trovata) print -1; else print n + 0 }
  ' "$dir/data.sql"
}

echo "Tabella                        Righe"
for voce in public.aziende public.dipendenti public.timbrature public.cantieri public.rapporti_intervento auth.users; do
  schema="${voce%%.*}"
  tabella="${voce#*.}"
  if [ "$schema" = "public" ] && ! grep -Eq "CREATE TABLE( IF NOT EXISTS)? \"?public\"?\.\"?${tabella}\"? " "$dir/schema.sql"; then
    errore "struttura senza la tabella $voce"
  fi
  righe=$(conta_righe "$schema" "$tabella")
  printf '%-30s %s\n' "$voce" "$righe"
  if [ "$righe" -lt 1 ]; then errore "dati assenti per $voce"; fi
done

echo "Dimensioni: roles $(du -h "$dir/roles.sql" | cut -f1), schema $(du -h "$dir/schema.sql" | cut -f1), data $(du -h "$dir/data.sql" | cut -f1)"
[ "$errori" -eq 0 ] || exit 1
echo "Backup completo."
