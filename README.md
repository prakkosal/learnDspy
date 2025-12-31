# DSPy Playground (DSPy + Docker Compose)

A small, readable sample project that exposes a web UI + HTTP API for running common DSPy patterns (from `dev.md`).

## Project structure

- `app/main.py`
  - FastAPI app
  - Web UI at `GET /`
  - DSPy demo APIs under `/api/*`
  - `POST /chat` endpoint (raw chat) that calls OpenAI through DSPy
  - `GET /health` endpoint
- `docker-compose.yml`
  - Runs the API container and loads environment variables from `.env`
- `.env`
  - Put your `OPENAI_API_KEY` here

## Requirements

- Docker Desktop (so you have `docker compose`)

## Setup

1. Open `.env`
2. Fill in:

```text
OPENAI_API_KEY=your_key_here
```

Model naming:

- `OPENAI_MODEL` defaults to `openai/gpt-4o-mini`
- You can also pass `model` in the request. If you pass `gpt-4o-mini` (no provider prefix), the server will treat it as `openai/gpt-4o-mini`.

## Run (Docker Compose)

From this folder:

```bash
docker compose up --build
```

API will be available at:

- `http://localhost:8000`

Web UI:

- Open `http://localhost:8000/` in your browser

## Features (dev.md)

- **Basic Question and Answer System**: `POST /api/qa`
- **Chain of the Thought**: `POST /api/cot`
- **Typed Predictions**: `POST /api/typed`
- **Retrieval Augmented Generation**: `POST /api/rag`
- **Multihop Reasoning**: `POST /api/multihop`
- **Teleprompter**: `POST /api/teleprompter`
- **Assistant (ReAct tools)**: `POST /api/assistant`
- **Data Generation**: `POST /api/data_generation`
- **Fine-tuning**: `GET /api/fine_tuning` (placeholder)

## Test

Health check:

```bash
curl http://localhost:8000/health
```

Chat:

```bash
curl -s http://localhost:8000/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"Write a haiku about Python."}'
```

Optional fields:

- `system`: provide a system instruction
- `model`: override the model for this request (defaults to `OPENAI_MODEL` or `openai/gpt-4o-mini`)

Example:

```bash
curl -s http://localhost:8000/chat \
  -H 'Content-Type: application/json' \
  -d '{"system":"You are a concise assistant.","message":"Explain Docker Compose in one sentence."}'
```

## Notes

- The server reads `OPENAI_API_KEY` from environment variables (via `.env`).
- If the OpenAI request fails, the API returns a `502` with the error message.