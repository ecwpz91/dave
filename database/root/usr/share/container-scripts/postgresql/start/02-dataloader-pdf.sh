# postgresql-start — load PDFs from the runtime data dir (volume mount at INGEST_DATA_DIR).

source "${CONTAINER_SCRIPTS_PATH}/ingest-common.sh"
ingest_load_pdfs_from_data_dir
