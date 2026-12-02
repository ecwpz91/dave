package io.dave.engine.rag;

import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.rag.RetrievalAugmentor;
import dev.langchain4j.store.embedding.EmbeddingStore;
import io.quarkiverse.langchain4j.easyrag.runtime.EasyRagConfig;
import io.quarkiverse.langchain4j.easyrag.runtime.EasyRetrievalAugmentor;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.function.Supplier;

/**
 * Supplies {@link EasyRetrievalAugmentor} using the application's {@link EmbeddingStore} bean (see
 * {@link DaveEmbeddingStoreProducer}). The default LangChain4j wiring resolves raw {@link EmbeddingStore} to
 * {@link io.quarkiverse.langchain4j.pgvector.PgVectorEmbeddingStore}, which breaks when the datasource is inactive.
 */
@ApplicationScoped
public class DaveRetrievalAugmentorSupplier implements Supplier<RetrievalAugmentor> {

    private final RetrievalAugmentor augmentor;

    @Inject
    public DaveRetrievalAugmentorSupplier(
            EasyRagConfig easyRagConfig,
            EmbeddingModel embeddingModel,
            EmbeddingStore<TextSegment> embeddingStore) {
        this.augmentor = new EasyRetrievalAugmentor(easyRagConfig, embeddingModel, embeddingStore);
    }

    @Override
    public RetrievalAugmentor get() {
        return augmentor;
    }
}
