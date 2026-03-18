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

---

## Deep Dive: Cal.ai Architecture

Cal.ai ($35M ARR in 12 months, team of 12-20) is the clearest comp:

- **Frontend:** Mobile app (likely React Native)
- **Backend:** Python + Node.js
- **AI Core:** OpenAI GPT-4o-mini vision API (NOT a proprietary model)
- **Cost per image:** ~$0.003 (~20K tokens via gpt-4o-mini). At 10 photos/day/user = under $1/month per user
- **Pipeline:** Photo → GPT-4o-mini identifies food → portion estimation → nutritional DB lookup → response
- **Portion estimation** is the hardest part — they use plate dimensions + depth sensor data when available
- **Moat is distribution, not tech.** $770K/month on ads. "You could wire up a vision model API call, wrap it in a React Native shell, and have a working prototype by dinner."
- **Known weakness:** 33% calorie error observed in testing; identified an apple as tikka masala in one test

### Advanced Food Scanning Pipeline (Research State-of-Art)

```
Track 1 (Semantics): GPT-4o identifies foods
Track 2 (Geometry):  DINOv2 estimates monocular depth for volume
Fusion: Semantic labels + 3D volume → mass → calorie lookup
```

---

## Deep Dive: Real-Time Video APIs

### Claude Vision — Detailed Costs

- Images tokenised as: `tokens = (width * height) / 750`
- Typical image (~1,600 tokens) on Sonnet: ~$0.0048/image
- On Haiku: ~$0.0016/image
- At 1 frame/sec: $0.29/min (Sonnet) or $0.10/min (Haiku)
- **No streaming video endpoint** — must send individual frames
- Best used for selective key-frame analysis, not continuous video

### OpenAI Realtime API — How It Actually Works

- Bidirectional audio + video over **WebRTC or WebSocket** (now GA as `gpt-realtime`)
- Video: capture frames client-side, downscale to 512-720px, send at **1-4 fps** (not 30fps)
- First-audio response: **250-500ms** on stable connections
- Streams partial responses for low perceived latency
- Cost: $32/MTok audio input, $64/MTok audio output; image/text at standard GPT-4o rates
- Struggles with small text in video; loses context after ~30 seconds continuous video
- Best for **short bursts** (30-60s) of camera analysis, not always-on

### Gemini Live API — The Cost Leader

| Model | Image/Video Input | Audio Input | Output |
|---|---|---|---|
| Gemini 2.5 Flash | $0.30/MTok | $1.00/MTok | $2.50/MTok |
| Gemini 2.5 Flash-Lite | $0.10/MTok | $0.30/MTok | $0.40/MTok |
| Gemini 3 Flash | $0.50/MTok | $1.00/MTok | $3.00/MTok |

- A 1024x1024 image = ~1,290 tokens. At Flash-Lite: **$0.000129/image** (~30x cheaper than Claude Sonnet)
- WebSocket-based, supports real-time video + audio + tool use
- Google Home Premium already uses this for live camera ("Is there a car in the driveway?")
- **Caveat:** Live API re-charges all accumulated context tokens each turn — long sessions get expensive
- **Risk:** Model versions deprecate fast (Gemini 2.0 Flash shuts down June 2026)

### On-Device Detection Models (2025)

| Model | Accuracy | Speed | Best For |
|---|---|---|---|
| RF-DETR | 60+ mAP (best) | Real-time | iOS (no anchors/NMS) |
| YOLO11 | Excellent | Best speed/accuracy | Cross-platform |
| MobileNet SSD | Good | Fastest | Older devices |

- Modern phones: 60+ TOPS NPU. INT8 quantized models run 3x faster with ~2% accuracy drop
- Frameworks: CoreML (iOS), TensorFlow Lite (cross-platform), ONNX Runtime, ExecuTorch

### The Hybrid Architecture (Used by 65% of Enterprise AI Apps)

```
Camera (30fps)
  │
  v
On-Device ML (detection, classification, motion) — <10ms
  │
  ├── High confidence (>0.85)? → Return immediately
  │
  └── Low confidence / complex → Send key frame to Cloud API (1-2s)
```

- Reduces cloud costs by ~50%
- Maintains 99%+ accuracy
- Most frames never leave device (privacy)
- Apple's approach: ~3B param on-device model (2-bit quantized) + server model for complex tasks

---

## Deep Dive: "Shazam for Parts" Implementation

### CLIP Vector Search — Step by Step

```
Product catalog images → CLIP encoder → 512-dim vectors → Vector DB
                                                              ↑
User photo → CLIP encoder → 512-dim vector → k-NN search ────┘
                                                              ↓
                                                     Top 5 matches
```

**CLIP serving options for Bun/TypeScript stack:**
- Python FastAPI microservice wrapping OpenAI CLIP
- Replicate API or Hugging Face Inference API (HTTP, no GPU needed)
- clip-as-a-service (gRPC/HTTP)
- ONNX Runtime for Web (experimental, large model)

**Vector DB options:**

| Database | Type | Free Tier | Best For |
|---|---|---|---|
| Qdrant | Open-source (Rust) | Unlimited self-host | Production, has JS client |
| Pinecone | Managed SaaS | ~300K embeddings | Easiest setup |
| FAISS | Library | Free | Embedded in app |
| ChromaDB | Open-source | Free | Prototyping |

### Fine-Tuning for Plumbing Parts

1. **Zero-shot CLIP** — works today, no training. Start here
2. **Fine-tune CLIP with LoRA** — use open_clip + 1K-5K labeled images per category. Creates "PlumbingCLIP"
3. **DINOv2** — self-supervised, excellent transfer learning with limited labeled data

### Barcode Scanning Libraries

| Library | Type | Formats | Notes |
|---|---|---|---|
| html5-qrcode | Open-source | 1D + 2D | Best for quick prototyping |
| Quagga2 | Open-source | 1D only | Actively maintained, issues on iOS |
| STRICH | Commercial | 1D + 2D | WebAssembly + WebGL, best accuracy |
| Scandit | Commercial | All | Enterprise-grade, handles damaged barcodes |

### Barcode → Product Databases

| Database | Coverage | Free |
|---|---|---|
| UPCitemdb | 690M+ items | Yes |
| Go-UPC | 1B+ items | Limited |
| EAN-Search | 1.08B EANs | Limited |

### The Full "Shazam for Parts" Pipeline

```
Camera
  ├── Barcode detected? → UPCitemdb lookup → Show product
  │
  └── No barcode → Photo captured
                     │
                     v
               CLIP embedding (Replicate API)
                     │
                     v
               Qdrant vector search → Top 5 candidates
                     │
                     v
               Claude Vision (confirm + explain)
                     │
                     v
               "This is a 15mm Hep2O push-fit elbow"
               + Screwfix link + price
```

---

## Sources

### Cal.ai / Food Scanning
- CNBC: How a Teenage CEO Built Cal AI
- Starter Story: Cal AI to $8M ARR
- ScienceDaily: AI Food Scanner Research (NYU, 2025)
- DEV: From Pixels to Calories with GPT-4o & DINOv2

### Real-Time Video APIs
- Claude Vision API Docs (platform.claude.com)
- OpenAI Realtime API Docs (platform.openai.com)
- Gemini Live API (ai.google.dev)
- Gemini API Pricing
- webrtcHacks: How OpenAI Does WebRTC

### Visual Search / Part ID
- Google Cloud Vision API Product Search
- Ultralytics: Semantic Image Search with CLIP + FAISS
- Pinecone: CLIP Image Search
- FashionCLIP for Product Similarity
- html5-qrcode (GitHub)
- UPCitemdb API

### On-Device ML
- Roboflow: Best Mobile Object Detection Models 2025
- Boolean Inc: Mobile AI Frameworks (ONNX, CoreML, TFLite)
- F22 Labs: On-Device AI Guide 2026
