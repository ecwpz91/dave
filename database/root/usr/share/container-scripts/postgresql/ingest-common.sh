# Shared helpers for pgvector + runtime document ingest (PDF today; extend with more loaders later).
# Sourced from start/*.sh during the sclorg postgresql-start phase.

: "${CONTAINER_SCRIPTS_PATH:=/usr/share/container-scripts/postgresql}"

# Runtime-mounted directory for source files (PDFs now; additional types can reuse this tree or subdirs).
: "${INGEST_DATA_DIR:=/opt/app-root/src/data}"

# If "true", discover PDFs under INGEST_DATA_DIR recursively (matches Easy RAG glob:** behavior).
# Default: only top-level *.pdf (historical behavior).
: "${INGEST_PDF_RECURSIVE:=false}"

# Optional cap on stored text bytes (e.g. 1048576). Empty or 0 = no truncation.
# Truncating loses tail content for long manuals; prefer raising limits or splitting upstream.
: "${INGEST_MAX_CONTENT_BYTES:=0}"

# Default matches AllMiniLmL6V2 / backend pgvector dimension; override via env if needed.
: "${INGEST_EMBEDDING_DIMS:=384}"

ingest_zero_vector_literal() {
  local n="${1:-384}" i s=
  for ((i = 0; i < n; i++)); do
    [[ -n "$s" ]] && s+=','
    s+=0
  done
  printf '[%s]' "$s"
}

ingest_ensure_vector_extension() {
  if [[ -z "${POSTGRESQL_DATABASE:-}" ]]; then
    echo "ingest: POSTGRESQL_DATABASE unset; skipping vector extension."
    return 0
  fi
  # CREATE EXTENSION requires superuser; POSTGRESQL_USER is not (see set_passwords / create_users).
  echo "=> ingest: CREATE EXTENSION vector in database ${POSTGRESQL_DATABASE} (if missing)"
  psql -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRESQL_DATABASE" \
    -c "CREATE EXTENSION IF NOT EXISTS vector;"
}

ingest_ensure_documents_table() {
  if [[ -z "${POSTGRESQL_DATABASE:-}" || -z "${POSTGRESQL_USER:-}" ]]; then
    echo "ingest: POSTGRESQL_DATABASE/POSTGRESQL_USER unset; skipping documents table."
    return 0
  fi
  local dims="$INGEST_EMBEDDING_DIMS"
  psql -v ON_ERROR_STOP=1 -U "$POSTGRESQL_USER" -d "$POSTGRESQL_DATABASE" -c "
    CREATE TABLE IF NOT EXISTS documents (
      id SERIAL PRIMARY KEY,
      filename TEXT NOT NULL UNIQUE,
      content TEXT,
      embedding vector(${dims})
    );
  "
}

# Load *.pdf from INGEST_DATA_DIR (placeholder embeddings; replace with real embeddings later).
# Creates `documents` only when there is at least one PDF to load (no empty table if data dir is missing or empty).
ingest_load_pdfs_from_data_dir() {
  if [[ -z "${POSTGRESQL_DATABASE:-}" || -z "${POSTGRESQL_USER:-}" ]]; then
    echo "ingest: credentials unset; skipping PDF load."
    return 0
  fi

  local dir="$INGEST_DATA_DIR"
  if [[ ! -d "$dir" ]]; then
    echo "ingest: data directory ${dir} missing; skipping PDF load (no documents table created)."
    return 0
  fi

  if ! command -v pdftotext >/dev/null 2>&1; then
    echo "ingest: pdftotext not found; install poppler-utils in the image. Skipping PDF load (no documents table created)."
    return 0
  fi

  local f pdfs=()
  if [[ "${INGEST_PDF_RECURSIVE}" == "true" ]]; then
    while IFS= read -r -d '' f; do
      [[ -f "$f" ]] && pdfs+=("$f")
    done < <(find "$dir" -type f \( -iname '*.pdf' \) -print0 2>/dev/null)
  else
    shopt -s nullglob
    for f in "$dir"/*.pdf; do
      [[ -f "$f" ]] || continue
      pdfs+=("$f")
    done
    shopt -u nullglob
  fi

  if [[ ${#pdfs[@]} -eq 0 ]]; then
    echo "ingest: no PDF files in ${dir}; nothing to load (no documents table created)."
    return 0
  fi

  ingest_ensure_documents_table

  for f in "${pdfs[@]}"; do
    ingest_insert_one_pdf "$f" || echo "ingest: warning: failed for $(basename "$f")"
  done
}

ingest_insert_one_pdf() {
  local pdf="$1" filename tag vec dims sql mark text_content maxb
  filename=$(basename "$pdf")
  dims="$INGEST_EMBEDDING_DIMS"
  vec=$(ingest_zero_vector_literal "$dims")

  text_content=$(pdftotext -q -nopgbrk "$pdf" - 2>/dev/null || true)
  # Preserve quotes and apostrophes — stripping them corrupts natural language for RAG.
  maxb="${INGEST_MAX_CONTENT_BYTES:-0}"
  if [[ -n "$maxb" && "$maxb" != "0" ]]; then
    text_content=$(printf '%s' "$text_content" | head -c "$maxb")
  fi

  # Unlikely delimiter collision vs. PDF body; still random enough for psql dollar-quoting.
  tag="ing_${RANDOM}_${RANDOM}_$$"
  mark=$(printf '$%s$' "$tag")
  sql="INSERT INTO documents (filename, content, embedding) VALUES ("
  sql+="'${filename//\'/''}', "
  sql+="${mark}${text_content}${mark}, "
  sql+="'${vec}'::vector) ON CONFLICT (filename) DO UPDATE SET content = EXCLUDED.content, embedding = EXCLUDED.embedding;"

  psql -v ON_ERROR_STOP=1 -U "$POSTGRESQL_USER" -d "$POSTGRESQL_DATABASE" -c "$sql"
}
