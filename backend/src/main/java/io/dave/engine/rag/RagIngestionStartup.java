package io.dave.engine.rag;

import dev.langchain4j.data.document.Document;
import dev.langchain4j.data.document.DocumentSplitter;
import dev.langchain4j.data.document.Metadata;
import dev.langchain4j.data.document.splitter.DocumentSplitters;
import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.store.embedding.EmbeddingStore;
import dev.langchain4j.store.embedding.EmbeddingStoreIngestor;
import io.quarkiverse.langchain4j.easyrag.runtime.EasyRagConfig;
import io.quarkiverse.langchain4j.easyrag.runtime.EasyRagIngestor;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Ordered RAG corpus load at startup: optional clear, then PostgreSQL {@code documents} (PDF pipeline),
 * then {@code knowledge-base/} via Easy RAG — both land in the same {@code embeddings} store.
 * <p>
 * Requires {@code quarkus.langchain4j.easy-rag.ingestion-strategy=MANUAL} so filesystem ingest runs here
 * after the documents bridge (not at extension init time).
 * <p>
 * We build {@link EasyRagIngestor} with the injected {@link EmbeddingStore} bean. Do not use
 * {@code EasyRagManualIngestion} here: it resolves {@code EmbeddingStore} via raw {@code CDI.select},
 * which can pick {@code PgVectorEmbeddingStore} even when this app's producer supplies an in-memory store.
 */
@ApplicationScoped
public class RagIngestionStartup {

    private static final Logger LOG = Logger.getLogger(RagIngestionStartup.class);

    @Inject
    Instance<DataSource> dataSource;

    @Inject
    EmbeddingModel embeddingModel;

    @Inject
    EmbeddingStore<TextSegment> embeddingStore;

    @Inject
    EasyRagConfig easyRagConfig;

    @ConfigProperty(name = "dave.rag.ingest-from-documents-table.enabled", defaultValue = "true")
    boolean ingestDocumentsTable;

    @ConfigProperty(name = "dave.rag.ingest-knowledge-base.enabled", defaultValue = "true")
    boolean ingestKnowledgeBase;

    @ConfigProperty(name = "dave.rag.ingest-from-documents-table.clear-embeddings-first", defaultValue = "true")
    boolean clearEmbeddingsFirst;

    @ConfigProperty(name = "dave.rag.embedding-store", defaultValue = "pgvector")
    String embeddingStoreMode;

    @ConfigProperty(name = "quarkus.datasource.active", defaultValue = "false")
    boolean datasourceActive;

    @ConfigProperty(name = "quarkus.langchain4j.easy-rag.max-segment-size")
    int maxSegmentSize;

    @ConfigProperty(name = "quarkus.langchain4j.easy-rag.max-overlap-size")
    int maxOverlapSize;

    void onStart(@Observes StartupEvent event) {
        if (!ingestDocumentsTable && !ingestKnowledgeBase) {
            LOG.info("RAG startup: both `documents` bridge and knowledge-base ingest are disabled");
            return;
        }

        if (clearEmbeddingsFirst) {
            LOG.info("RAG startup: clearing embedding store before ingest");
            embeddingStore.removeAll();
        }

        if (ingestDocumentsTable) {
            if (isMemoryEmbeddingStore()) {
                LOG.info("RAG startup: in-memory embedding store; skipping `documents` table ingest");
            } else if (!dataSource.isResolvable()) {
                LOG.warn("RAG startup: no JDBC DataSource; skipping `documents` table ingest");
            } else {
                ingestDocumentsFromDatabase();
            }
        }

        if (ingestKnowledgeBase) {
            new EasyRagIngestor(embeddingModel, embeddingStore, easyRagConfig).ingest();
            LOG.info("RAG startup: knowledge-base (Easy RAG) ingest finished");
        }
    }

    private void ingestDocumentsFromDatabase() {
        List<Document> docs = loadDocuments();
        if (docs.isEmpty()) {
            LOG.warn("RAG startup: no rows in `documents` with non-empty content (skipping DB ingest)");
            return;
        }

        DocumentSplitter splitter = DocumentSplitters.recursive(maxSegmentSize, maxOverlapSize);
        EmbeddingStoreIngestor ingestor = EmbeddingStoreIngestor.builder()
                .documentSplitter(splitter)
                .embeddingModel(embeddingModel)
                .embeddingStore(embeddingStore)
                .build();

        int segmentCount = 0;
        for (Document doc : docs) {
            segmentCount += splitter.split(doc).size();
            ingestor.ingest(doc);
        }

        LOG.infof(
                "RAG startup: ingested %d row(s) from `documents` (%d text segment(s) after split) into the vector store",
                docs.size(),
                segmentCount);
    }

    private List<Document> loadDocuments() {
        List<Document> out = new ArrayList<>();
        String sql = """
                SELECT id, filename, content
                FROM documents
                WHERE content IS NOT NULL AND length(trim(content)) > 0
                ORDER BY id
                """;
        try (Connection conn = dataSource.get().getConnection();
                PreparedStatement ps = conn.prepareStatement(sql);
                ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                int id = rs.getInt("id");
                String filename = rs.getString("filename");
                String content = rs.getString("content");
                Metadata metadata = new Metadata();
                metadata.put("source", "documents");
                metadata.put("document_id", id);
                metadata.put("filename", filename == null ? "" : filename);
                out.add(Document.from(content, metadata));
            }
        } catch (SQLException e) {
            // PostgreSQL: 42P01 = undefined_table — optional PDF pipeline; not an application fault.
            if ("42P01".equals(e.getSQLState())) {
                LOG.warnf("RAG startup: `documents` table is missing; skipping DB ingest");
            } else {
                LOG.errorf(e, "RAG startup: failed to read `documents` table: %s", e.getMessage());
            }
        }
        return out;
    }

    private boolean isMemoryEmbeddingStore() {
        if (!datasourceActive) {
            return true;
        }
        String m = embeddingStoreMode.trim().toLowerCase();
        return "memory".equals(m) || "in-memory".equals(m);
    }
}
