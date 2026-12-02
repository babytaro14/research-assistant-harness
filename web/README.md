# Refero web UI (roadtoycmu)

Next.js front end for the research harness. It talks to the Python API in `../api`.

## Run locally
```bash
# 1. API (from the repo root)
pip install -r api/requirements.txt
uvicorn api.server:app --port 8000          # real runs need OPENROUTER_API_KEY
REFERO_MOCK=1 uvicorn api.server:app --port 8000   # scripted sample run, no key, labelled as placeholder

# 2. Web
cd web && cp .env.example .env.local && npm install && npm run dev
```

## Deploy
- Web: Vercel, root directory `web`, env `NEXT_PUBLIC_API_URL` = the API's public URL.
- API: any host that keeps a process alive (Render, Railway, Hugging Face Space), start command `uvicorn api.server:app --host 0.0.0.0 --port $PORT`. Set `OPENROUTER_API_KEY` and `REFERO_CORS` (the Vercel origin).
- Runs are stored under `runs/` on the API host, so Recents only survive while that disk does.

## How the UI maps to the harness
`api/server.py` hooks `Run.checkpoint`, `Run.add_note`, `search_papers` and `request_approval` at import time and streams them as server-sent events. Nothing in `harness/` is modified. Event types: `start`, `stage`, `activity`, `note`, `state`, `approval_request`, `done`, `error`. The scope and plan gates pause the run until the browser posts to `/runs/{id}/approval`.

Design: Fraunces (large headlines), Instrument Sans (interface), Geist Mono (citations). Components from Magic UI: blur-fade. Direction follows the unslop skill by Damir Sokolovsky (CC BY 4.0).
