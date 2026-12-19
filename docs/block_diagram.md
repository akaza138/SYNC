# VCreation — Speech to Sign Language Translation System

## Block Diagram

```mermaid
graph TB
    subgraph USER_INPUT["🎤 User Input Layer"]
        MIC["Microphone<br/>(Live Audio)"]
        TEXT["Text Input<br/>(Manual Typing)"]
    end

    subgraph FRONTEND["⚛️ Frontend — Next.js 16 + React 19"]
        direction TB

        subgraph HOOKS["Custom Hooks"]
            SR["useSpeechRecognition.ts<br/>─────────────────<br/>• Web Speech API wrapper<br/>• Continuous listening mode<br/>• Auto-reconnect on end/error<br/>• Returns: transcript, isListening"]
        end

        subgraph UTILS["Utilities"]
            TOK["translator.ts<br/>─────────────────<br/>• Filler-word removal<br/>• SIGN_GLOSS_MAP lookup<br/>• Number-word conversion<br/>• Alphabet expansion<br/>• Fallback tokenizer"]
        end

        subgraph COMPONENTS["React Components"]
            DASH["Dashboard.tsx<br/>─────────────────<br/>• Main UI orchestrator<br/>• Mic / text input controls<br/>• Speed control (0.5x–2x)<br/>• Token display with highlights<br/>• Alphabet vs Word splitting"]
            SIGN["SignModel.tsx<br/>─────────────────<br/>• 3D avatar (Stacy GLB)<br/>• Animation queue processor<br/>• Word→animation mapping<br/>• Three.js / R3F rendering"]
        end

        subgraph OVERLAY["2D Overlay Layer"]
            ASL["ASL Alphabet Overlay<br/>─────────────────<br/>• Sprite sheet renderer<br/>• asl-alphabet.png (7×4 grid)<br/>• Letter-by-letter playback<br/>• Progress counter"]
        end
    end

    subgraph API_LAYER["🔗 API Layer — Next.js Server Route"]
        ROUTE["/api/translate — route.ts<br/>─────────────────<br/>• POST endpoint<br/>• Claude system prompt<br/>• ASL gloss conversion rules<br/>• Fingerspelling expansion<br/>• JSON parsing + fallback"]
    end

    subgraph AI_SERVICE["🧠 AI Service"]
        CLAUDE["Anthropic Claude API<br/>─────────────────<br/>• Model: claude-haiku-5-5 (override with ANTHROPIC_MODEL)<br/>• English → ASL Gloss<br/>• Topic-Comment reordering<br/>• Name fingerspelling"]
    end

    subgraph ASSETS["📦 Static Assets"]
        GLB["Stacy 3D Model<br/>(S3 CDN — .glb)"]
        SPRITE["asl-alphabet.png<br/>(Sprite Sheet)"]
    end

    %% Connections
    MIC -->|"Audio Stream"| SR
    TEXT -->|"Enter Key"| DASH
    SR -->|"transcript string"| DASH
    DASH -->|"transcript"| TOK
    TOK -->|"local tokens<br/>(fallback)"| DASH
    DASH -->|"POST { text }"| ROUTE
    ROUTE -->|"fetch"| CLAUDE
    CLAUDE -->|"JSON array<br/>ASL gloss tokens"| ROUTE
    ROUTE -->|"{ tokens: [...] }"| DASH
    DASH -->|"wordTokens[]"| SIGN
    DASH -->|"alphabetLetters[]"| ASL
    GLB -->|"GLTF load"| SIGN
    SPRITE -->|"background-image"| ASL

    %% Styling
    classDef inputBox fill:#1e3a5f,stroke:#3b82f6,stroke-width:2px,color:#e0f0ff
    classDef frontendBox fill:#1a1a2e,stroke:#7c3aed,stroke-width:2px,color:#e0d4ff
    classDef apiBox fill:#1a2e1a,stroke:#22c55e,stroke-width:2px,color:#d4ffd4
    classDef aiBox fill:#3a1a2e,stroke:#ec4899,stroke-width:2px,color:#ffe0f0
    classDef assetBox fill:#2e2a1a,stroke:#eab308,stroke-width:2px,color:#fff4d4

    class MIC,TEXT inputBox
    class SR,TOK,DASH,SIGN,ASL frontendBox
    class ROUTE apiBox
    class CLAUDE aiBox
    class GLB,SPRITE assetBox
```

---

## Data Flow Summary

```mermaid
sequenceDiagram
    participant U as 👤 User
    participant SR as 🎤 Speech Recognition
    participant D as 📱 Dashboard
    participant T as 🔤 Local Tokenizer
    participant API as 🔗 /api/translate
    participant C as 🧠 Claude AI
    participant SM as 🧍 3D Sign Model
    participant AO as 🖼️ Alphabet Overlay

    U->>SR: Speaks into microphone
    SR->>D: transcript (continuous)
    D->>T: tokenizeTranscript(text)
    T-->>D: fallback tokens
    D->>API: POST { text }
    API->>C: English text + ASL system prompt
    C-->>API: JSON array of gloss tokens
    API-->>D: { tokens: ["HELLO","ME","GO","C-O-L-L-E-G-E"] }

    Note over D: Split tokens into<br/>wordTokens + alphabetLetters

    D->>SM: wordTokens[] (e.g. HELLO, GO)
    SM->>SM: Map token → 3D animation<br/>Play sequentially

    D->>AO: alphabetLetters[] (e.g. C,O,L,L,E,G,E)
    AO->>AO: Show sprite for each letter<br/>with timed progression
```

---

## Component Architecture

| Layer | File | Role |
|-------|------|------|
| **Page** | `src/app/page.tsx` | Entry point — renders Dashboard |
| **Layout** | `src/app/layout.tsx` | Root layout with metadata |
| **Styles** | `src/app/globals.css` | Global styles |
| **Component** | `src/components/Dashboard.tsx` | Main UI — controls, canvas, overlay |
| **Component** | `src/components/SignModel.tsx` | 3D avatar with animation queue |
| **Hook** | `src/hooks/useSpeechRecognition.ts` | Web Speech API wrapper |
| **Utility** | `src/utils/translator.ts` | Local English → ASL gloss tokenizer |
| **API Route** | `src/app/api/translate/route.ts` | Server-side Claude translation |
| **Asset** | `public/asl-alphabet.png` | ASL alphabet sprite sheet |
| **Asset** | External S3 CDN | Stacy 3D model (.glb) |

---

## Technology Stack

| Category | Technology |
|----------|-----------|
| **Framework** | Next.js 16 (App Router) |
| **UI Library** | React 19 |
| **3D Rendering** | Three.js + React Three Fiber + Drei |
| **AI Translation** | Anthropic Claude Haiku 5.5 |
| **Speech Input** | Web Speech API (browser-native) |
| **Icons** | Lucide React |
| **Language** | TypeScript |
| **Styling** | CSS-in-JS (styled-jsx) + Tailwind |

---

## Key Design Decisions

> [!IMPORTANT]
> **Dual rendering pipeline** — Word-level signs use a 3D animated avatar (Three.js), while individual letters use a 2D sprite-sheet overlay. This avoids needing 26 separate 3D hand-pose models.

> [!NOTE]
> **AI + local fallback** — Claude provides high-quality ASL gloss, but the local `translator.ts` tokenizer acts as an instant fallback if the API is slow or unavailable.

> [!TIP]
> **Debounced translation** — The Claude API call is debounced by 800ms to avoid excessive requests during continuous speech input.
