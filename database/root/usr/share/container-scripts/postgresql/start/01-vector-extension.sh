# postgresql-start — runs after the server is up for this boot cycle (sclorg sources this file).
# Ensures pgvector exists in the application database (POSTGRESQL_EXTENSIONS alone targets the wrong DB).

source "${CONTAINER_SCRIPTS_PATH}/ingest-common.sh"
ingest_ensure_vector_extension
