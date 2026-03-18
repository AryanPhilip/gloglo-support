import os
from functools import lru_cache

from fastapi import FastAPI
from pydantic import BaseModel, Field
from sentence_transformers import CrossEncoder, SentenceTransformer


EMBEDDING_MODEL = os.getenv(
    "RETRIEVAL_EMBEDDING_MODEL", "Qwen/Qwen3-Embedding-0.6B"
)
RERANKER_MODEL = os.getenv(
    "RETRIEVAL_RERANKER_MODEL", "Qwen/Qwen3-Reranker-0.6B"
)
DEVICE = os.getenv("RETRIEVAL_DEVICE", "cpu")
DEFAULT_INSTRUCTION = os.getenv(
    "RETRIEVAL_QUERY_INSTRUCTION",
    "Given a customer support question, retrieve the most relevant GloGlo policy, shipping, product, safety, or usage passages.",
)


class EmbedQueryRequest(BaseModel):
    query: str
    instruction: str | None = None


class DocumentInput(BaseModel):
    text: str


class EmbedDocumentsRequest(BaseModel):
    documents: list[DocumentInput]


class RerankCandidate(BaseModel):
    id: str
    text: str


class RerankRequest(BaseModel):
    query: str
    candidates: list[RerankCandidate]


app = FastAPI(title="gloglo-retrieval-sidecar")


@lru_cache(maxsize=1)
def get_embedding_model() -> SentenceTransformer:
    return SentenceTransformer(
        EMBEDDING_MODEL,
        trust_remote_code=True,
        device=DEVICE,
    )


@lru_cache(maxsize=1)
def get_reranker_model() -> CrossEncoder:
    return CrossEncoder(
        RERANKER_MODEL,
        trust_remote_code=True,
        device=DEVICE,
    )


def format_query(query: str, instruction: str | None) -> str:
    resolved_instruction = instruction or DEFAULT_INSTRUCTION
    return f"Instruct: {resolved_instruction}\nQuery: {query}"


@app.get("/health")
def health():
    return {
        "status": "ok",
        "embedding_model": EMBEDDING_MODEL,
        "reranker_model": RERANKER_MODEL,
        "device": DEVICE,
    }


@app.post("/embed/query")
def embed_query(payload: EmbedQueryRequest):
    model = get_embedding_model()
    embeddings = model.encode(
        [format_query(payload.query, payload.instruction)],
        normalize_embeddings=True,
        convert_to_numpy=True,
    )
    return {
        "model": EMBEDDING_MODEL,
        "embeddings": embeddings.tolist(),
    }


@app.post("/embed/documents")
def embed_documents(payload: EmbedDocumentsRequest):
    model = get_embedding_model()
    embeddings = model.encode(
        [document.text for document in payload.documents],
        normalize_embeddings=True,
        convert_to_numpy=True,
    )
    return {
        "model": EMBEDDING_MODEL,
        "embeddings": embeddings.tolist(),
    }


@app.post("/rerank")
def rerank(payload: RerankRequest):
    model = get_reranker_model()
    scores = model.predict(
        [(payload.query, candidate.text) for candidate in payload.candidates]
    )
    results = [
        {"id": candidate.id, "score": float(score)}
        for candidate, score in zip(payload.candidates, scores)
    ]
    results.sort(key=lambda item: item["score"], reverse=True)
    return {
        "model": RERANKER_MODEL,
        "results": results,
    }
