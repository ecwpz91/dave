package io.dave.engine.rag;

import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.store.embedding.EmbeddingStore;
import dev.langchain4j.store.embedding.inmemory.InMemoryEmbeddingStore;
import io.quarkiverse.langchain4j.pgvector.PgVectorEmbeddingStore;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.enterprise.inject.Produces;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Single {@link EmbeddingStore} for the application: in-memory when {@code dave.rag.embedding-store} is
 * {@code memory} or {@code in-memory}, otherwise the {@link PgVectorEmbeddingStore} from
 * {@code quarkus-langchain4j-pgvector} (that bean is a {@link io.quarkus.arc.DefaultBean}; this producer wins for
 * {@code EmbeddingStore} injection so there is no ambiguity).
 * <p>
 * If {@code quarkus.datasource.active} is false, Easy RAG and the rest of the app must not resolve
 * {@link PgVectorEmbeddingStore} (it would touch the inactive Agroal bean), so we always return an
 * {@link InMemoryEmbeddingStore} regardless of {@code dave.rag.embedding-store}.
 */
@ApplicationScoped
public class DaveEmbeddingStoreProducer {

    private static final Logger LOG = Logger.getLogger(DaveEmbeddingStoreProducer.class);

    @Produces
    @ApplicationScoped
    public EmbeddingStore<TextSegment> embeddingStore(
            @ConfigProperty(name = "quarkus.datasource.active", defaultValue = "false") boolean datasourceActive,
            @ConfigProperty(name = "dave.rag.embedding-store", defaultValue = "pgvector") String mode,
            Instance<PgVectorEmbeddingStore> pgVectorStore) {

        if (!datasourceActive) {
            if ("pgvector".equals(mode.trim().toLowerCase())) {
                LOG.warn(
                        "dave.rag.embedding-store=pgvector but quarkus.datasource.active=false; using in-memory embedding store.");
            }
            return new InMemoryEmbeddingStore<>();
        }

        String m = mode.trim().toLowerCase();
        if ("memory".equals(m) || "in-memory".equals(m)) {
            return new InMemoryEmbeddingStore<>();
        }
        if (!"pgvector".equals(m)) {
            throw new IllegalArgumentException(
                    "Unknown dave.rag.embedding-store: " + mode + " (expected pgvector, memory, or in-memory)");
        }
        return pgVectorStore.get();
    }
}
