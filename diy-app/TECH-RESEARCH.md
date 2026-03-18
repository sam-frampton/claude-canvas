# AI DIY Diagnosis App - Technical Research

## Real-Time Video & "Shazam for Parts" Technical Approaches

### How Cal.ai & Similar Food Scanners Work

Cal.ai uses a simple pipeline: user takes photo → image sent to multimodal LLM (GPT-4o/similar) via API → model identifies food + estimates nutrition → results in ~2-5s. They layer a proprietary food database for accuracy. It's a thin client sending photos to cloud APIs - the "magic" is prompt engineering, UX speed, and the database layer.

---

## Three Tiers of Real-Time Camera AI

### Tier 1: Photo Snap + Cloud API (MVP)

User taps capture → image sent to multimodal LLM → response in 2-5 seconds.

| API | Latency | Cost/image | Quality |
|-----|---------|------------|---------|
| Claude Vision (Sonnet) | 2-4s | ~$0.003-0.01 | Excellent diagnosis/reasoning |
| GPT-4o | 2-4s | ~$0.005-0.015 | Great object identification |
| Gemini 2.0 Flash | 1-3s | ~$0.001-0.005 | Fastest, cheapest |
| Gemini 2.5 Pro | 3-6s | ~$0.01-0.02 | Best reasoning |

**Verdict:** Start here. Gemini Flash for speed, Claude for complex diagnosis.

### Tier 2: Streaming Video ("FaceTime with AI Dad")

- **OpenAI Realtime API** — audio + vision, ~$0.04/min, ~500ms latency
- **Gemini Multimodal Live API** — WebSocket-based real-time video + audio, ~1-2s latency
- **Custom WebRTC** — stream to server, extract keyframes, send to any vision API

**Verdict:** 6-12 month play. Gemini's Multimodal Live API most accessible.

### Tier 3: On-Device ML (Pre-processing)

- CoreML / ML Kit for object detection, barcode scanning, text recognition (~10-50ms)
- TensorFlow Lite / ONNX Runtime for custom models
- Apple VisionKit can run CLIP-like embeddings locally

**Verdict:** Use for barcode scanning + pre-filtering. Not enough alone for diagnosis.

---

## "Shazam for Parts" - Visual Product Identification

### Approach A: Multimodal LLM Direct

Ask Claude/GPT-4o: "What plumbing part is this?"
- **Pros:** Works today, good at common parts, no custom ML
- **Cons:** Can hallucinate part numbers, no real-time pricing

### Approach B: CLIP Embeddings + Vector Search

1. Build product catalog (scrape Screwfix/B&Q images)
2. Generate CLIP embeddings per product image
3. Store in vector DB (Pinecone, Qdrant, ChromaDB, pgvector)
4. User photo → CLIP embedding → nearest-neighbor search → top matches

- **Pros:** Fast (~100ms search), scales to millions of products
- **Cons:** Need to build/maintain catalog

### Approach C: Hybrid LLM + Vector Search (Recommended)

1. User photo → CLIP embedding → vector search → top 5 candidates
2. Send photo + candidates to LLM → picks exact match + explains
3. LLM provides context ("15mm compression fitting, used for...")

### Product Data Sources

| Source | Products | Access |
|--------|----------|--------|
| Screwfix | ~30K+ plumbing/electrical | Web scraping |
| B&Q / TradePoint | Full catalog | Scraping + affiliate API |
| Amazon Product Advertising API | Product search + pricing | Official API |
| Barcode DBs (UPCitemdb) | Barcode → product mapping | APIs |

---

## Recommended MVP Architecture

```
Phone (PWA)
  ├── Camera capture (getUserMedia)
  ├── Barcode scanner (QuaggaJS / ZXing, on-device)
  └── Photo upload
        │
        v
Server (Bun.serve)
  ├── /api/diagnose  → Claude/Gemini for diagnosis
  ├── /api/identify  → CLIP + vector search for part ID
  ├── /api/guide     → step-by-step repair generation
  └── /api/escalate  → tradesperson handoff
        │
  ├── Product DB (SQLite + pgvector)
  ├── Vector index of product images
  └── Diagnosis cache
```

### Tech Stack

| Layer | Tech | Why |
|-------|------|-----|
| Frontend | PWA (React + Bun) | All phones, camera access, installable |
| Camera | getUserMedia + `<video>` | Native browser API |
| Barcode | QuaggaJS or html5-qrcode | On-device, instant |
| Vision API | Gemini Flash + Claude | Speed + reasoning |
| Part matching | CLIP + pgvector | "Shazam" experience |
| Server | Bun.serve() | Fast, simple |
| Database | bun:sqlite | Product catalog + embeddings |

### Cost at Scale

| Usage | Monthly Cost |
|-------|-------------|
| 1K diagnoses/mo | ~$5-15 |
| 10K diagnoses/mo | ~$50-150 |
| 100K diagnoses/mo | ~$500-1,500 |

---

## Phased Build Plan

**Phase 1 (Weekend):** Photo capture → Claude Vision → diagnosis + parts list. Prove diagnosis quality.

**Phase 2 (Week 2-3):** Product DB + CLIP vector search. Scrape Screwfix, build embeddings.

**Phase 3 (Month 2):** Real-time video via Gemini Multimodal Live API. "FaceTime with AI dad."

**Phase 4 (Month 3+):** Data flywheel. Store diagnoses, feedback loop, UK-specific patterns.
