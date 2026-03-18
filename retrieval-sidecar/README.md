# Retrieval Sidecar

Local CPU-oriented service for the GloGlo support demo.

## Endpoints

- `GET /health`
- `POST /embed/query`
- `POST /embed/documents`
- `POST /rerank`

## Models

- Embedder: `Qwen/Qwen3-Embedding-0.6B`
- Reranker: `Qwen/Qwen3-Reranker-0.6B`

Override either model with environment variables:

```bash
export RETRIEVAL_EMBEDDING_MODEL=Qwen/Qwen3-Embedding-0.6B
export RETRIEVAL_RERANKER_MODEL=Qwen/Qwen3-Reranker-0.6B
export RETRIEVAL_DEVICE=cpu
```

## Run

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8001
```
