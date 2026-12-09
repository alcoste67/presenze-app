#!/usr/bin/env bash
# Scarica tutti i file di tutti i bucket dello Storage Supabase in
# <cartella>/<bucket>/<percorso>, verificando numero e dimensione rispetto a
# storage.objects. Nel log solo conteggi e dimensioni: i nomi dei file
# possono contenere dati di clienti.
# Variabili: SUPABASE_DB_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
set -euo pipefail

dest="${1:?uso: scarica-storage.sh <cartella di destinazione>}"
: "${SUPABASE_DB_URL:?}" "${SUPABASE_URL:?}" "${SUPABASE_SERVICE_ROLE_KEY:?}"
# Oltre questa soglia il download completo ogni notte pesa troppo sul traffico
# del piano Free: è il momento di passare a una copia incrementale.
SOGLIA_AVVISO_BYTE=$((150 * 1024 * 1024))

mkdir -p "$dest"
elenco=$(mktemp)
trap 'rm -f "$elenco"' EXIT

psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -At -F $'\t' -c \
  "select bucket_id, name, coalesce((metadata->>'size')::bigint, -1)
     from storage.objects
    order by bucket_id, name" > "$elenco"

attesi=$(grep -c . "$elenco" || true)
if [ "$attesi" -lt 1 ]; then
  echo "::error::Nessun file trovato in storage.objects: backup dei file sospetto"
  exit 1
fi

codifica() { python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe="/"))' "$1"; }

scaricati=0
byte_totali=0
while IFS=$'\t' read -r bucket nome dimensione; do
  # Il percorso arriva dal database ma è scelto dai client che caricano i file:
  # mai scrivere fuori dalla cartella di destinazione.
  case "/$bucket/$nome/" in
    *"/../"* | *"/./"* | *"//"*) echo "::error::Percorso non valido nel bucket $bucket"; exit 1 ;;
  esac

  file="$dest/$bucket/$nome"
  mkdir -p "$(dirname "$file")"
  curl -sS --fail --retry 3 --retry-delay 5 --max-time 120 \
    -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
    -o "$file" \
    "$SUPABASE_URL/storage/v1/object/authenticated/$(codifica "$bucket")/$(codifica "$nome")" </dev/null \
    || { echo "::error::Download non riuscito di un file del bucket $bucket"; exit 1; }

  effettiva=$(wc -c < "$file" | tr -d ' ')
  if [ "$dimensione" -ge 0 ] && [ "$effettiva" -ne "$dimensione" ]; then
    echo "::error::Dimensione diversa da quella registrata per un file del bucket $bucket ($effettiva invece di $dimensione byte)"
    exit 1
  fi
  scaricati=$((scaricati + 1))
  byte_totali=$((byte_totali + effettiva))
done < "$elenco"

if [ "$scaricati" -ne "$attesi" ]; then
  echo "::error::Scaricati $scaricati file su $attesi"
  exit 1
fi

echo "Bucket                         File"
cut -f1 "$elenco" | sort | uniq -c | awk '{ printf "%-30s %s\n", $2, $1 }'
echo "Storage: $scaricati file, $((byte_totali / 1024)) kB"

if [ "$byte_totali" -gt "$SOGLIA_AVVISO_BYTE" ]; then
  echo "::warning::Lo Storage supera i 150 MB: valutare il passaggio a una copia incrementale dei file"
fi
