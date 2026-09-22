<h1 align="center">Shebin Mohan K</h1>

<p align="center">
  <b>AI Engineer</b> · Bengaluru, India<br>
  <a href="https://www.shebinmohank.com">shebinmohank.com</a>
</p>

<p align="center">
  <i>I decide what counts as a correct answer, then hold the system to it.</i>
</p>

---

## About

I build LLM and agent systems, and the interesting problem is rarely the model. It is deciding
what a correct answer looks like, then proving the system actually produces one.

That is what most of my work has in common: grounding a workflow in real data, writing the
evaluation before the feature, and leaving a clear path back to a person for the cases a model
should not settle alone.

- Currently building **[TraceBisect](https://github.com/ShebinKMohan/TraceBisect)** — finding the first real divergence between two traces of the same program
- Interested in how agent output gets **verified** rather than trusted
- Reach me at **[shebinofficial14@gmail.com](mailto:shebinofficial14@gmail.com)**

## Projects

### [TraceBisect](https://github.com/ShebinKMohan/TraceBisect)

Two runs of the same program disagree. TraceBisect aligns the traces and finds the first point
where they genuinely diverge, rather than the first point where they merely look different, then
generates a pytest file that reproduces it.

`Python` · MIT · 18,195 lines of source across 34 modules · 12,686 lines of tests across 31 modules
· 519 tests · CI on Python 3.10 through 3.13, Linux and macOS

### [Grove](https://marketplace.visualstudio.com/items?itemName=ShebinMohanK.grove-pilot)

Run two coding agents on one repository and you find out they collided at merge time, which is
too late. Grove watches the work while it is still running, predicts where changes are about to
overlap, and sequences the merge instead of leaving you to untangle it.

`TypeScript` · VS Code extension, published · 11,793 lines

### [Manifold](https://www.shebinmohank.com/projects/manifold.html)

A shared canvas where interior designers place products against a floor plan, with agents doing
the catalogue matching and saying plainly where the catalogue has no answer. Built for a real
client and self-hosted on infrastructure I run.

`TypeScript` · `React` · `Bun` · `SQLite` · `WebSockets`

### Hospital booking concierge

A patient asks to move Tuesday's scan in their own words. One agent reads the request and drives
the hospital's own booking API through fifteen tools, rather than walking them down a fixed
script. Built end to end; the client did not take it to production.

`Python` · `FastAPI` · `LangChain` · `DynamoDB` · retrieval over scheduling data

## What I work with

**Languages** Python · TypeScript · SQL

**LLM and agents** RAG · LangGraph · LangChain · MCP · OpenAI Realtime API · Gemini Live API

**Backend** FastAPI · WebSockets · REST · Pydantic

**Data** PostgreSQL · DynamoDB · Redis · Pinecone · embeddings and vector search

**Engineering** Docker · Docker Compose · Git · GitHub Actions · pytest

## Also

Co-authored a conference abstract on a real-time clinical imaging system, where I built the
FastAPI service and the WebSocket video and control layer that connects a screening site to a
remote clinician.

<p align="center">
  <a href="https://www.shebinmohank.com">Portfolio</a> ·
  <a href="https://www.linkedin.com/in/shebin-mohan-k">LinkedIn</a> ·
  <a href="mailto:shebinofficial14@gmail.com">Email</a>
</p>
