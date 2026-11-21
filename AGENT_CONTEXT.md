# 🌾 Agridirect — Complete Master AI Project Context & Specification
> **Primary AI Instruction:** Read and parse this single document completely. It contains the exhaustive architectural blueprint, business domain models, security protocols, algorithms, and implementation guidelines for the **Agridirect** repository. Any AI agent reading this document will possess 100% of the context required to understand, debug, extend, or refactor this codebase.

---

## 1. Executive Project Summary

**Agridirect** is an enterprise-hardened direct farmer-to-consumer marketplace for long-shelf-life agricultural commodities (oilseeds, pulses, grains, and dry spices). 

The platform is engineered around six non-negotiable architectural pillars:
1. **Predatory Middleman Elimination:** Connects farmers directly to retail buyers and community buying pools, bypassing APMC market-yard commission agents and wholesale distributors.
2. **Farmer Land Verification (RTC/KYC):** Enforces state land revenue verification (Karnataka Record of Rights, Tenancy and Crops) before produce is flagged as verified.
3. **24-Hour Post-Delivery Quality Escrow State Machine:** All buyer funds are cryptographically locked in escrow upon purchase. Payout is released to the farmer only upon buyer acceptance or after a 24-hour dispute window expires without contestation.
4. **Community Bulk-Buying Pools:** Neighborhood buyers (e.g., apartment associations) aggregate purchasing power to unlock wholesale pricing with shared, proportional delivery fees.
5. **Farmer Sovereignty on Logistics:** Farmers retain granular acceptance rights over home delivery requests based on vehicle payload and road distance.
6. **Enterprise SOC Cyber Defense & SIEM:** Equipped with a built-in Security Operations Center (SOC) telemetry pipeline, sliding-window brute-force guards, SQLi/XSS tautology shields, financial boundary sanitizers, and Content Security Policy (CSP).

---

## 2. Technology Stack & Tooling

| Layer | Technologies | Details |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18.3, TypeScript 5.5, Vite 5.4 | Single Page Application (SPA) with bundler mode `moduleResolution` |
| **Styling & Design System** | Tailwind CSS 3.4, PostCSS, Lucide React | Agricultural palette (Emerald, Amber, Blue, Stone) with Plus Jakarta Sans |
| **State & Persistence** | React Context API, Web Storage API, Window Events | In-memory + `localStorage` dual-sync with cross-tab broadcast listening |
| **Identity & OAuth** | Google Identity Services (GIS) SDK, Custom Auth | Client-side OAuth 2.0 Web Client (`accounts.google.com/gsi/client`) |
| **Backend / Database** | Supabase Cloud Postgres (Optional / Dual-Mode) | Fine-grained Row Level Security (RLS) & Domain `CHECK` constraints |
| **Computer Vision / AI** | Client-Side Forensic Scanner + Google Gemini API | Local noise-floor / Laplacian variance analysis + Gemini Multimodal Vision |
| **Security Operations** | Custom In-Memory SIEM, RateLimiter, CSP | Tautology blocking, XSS sanitization, 60s sliding window lockout |
| **Testing Harness** | Node.js Test Runner (`node --test`) | 34 automated unit, BVA, whitebox, and cybersecurity test suites |

### Key Developer Commands
```powershell
# Run local development server (port 3000)
npm run dev

# Run all 34 automated unit, security, and whitebox tests
npm test

# Run full TypeScript check and Vite production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 3. Directory Map & File Responsibilities

```text
agridirect/
├── index.html                   # HTML entry point: strict CSP meta tags, Google GIS script, fonts
├── vite.config.ts               # Vite configuration: dev/preview server security headers (port 3000)
├── tailwind.config.js           # Tailwind design tokens, typography, and custom farm colors
├── tsconfig.json                # TypeScript strict configuration (ES2020, Bundler resolution)
├── package.json                 # Project dependencies, scripts (test, build, dev)
├── .gitignore                   # Excludes node_modules, dist, .env, .env.local, .env.*
├── .env.example                 # Reference environment template with placeholder variable names
├── .env.local                   # Local secret-free environment keys (gitignored)
├── supabase_schema.sql          # Standard PostgreSQL database schema
├── supabase_hardened_schema.sql # Production schema with strict RLS policies & SQLi domain constraints
├── tests/
│   ├── blackbox.test.ts         # Boundary Value Analysis (BVA), shelf life, pool transitions, escrow
│   ├── whitebox.test.ts         # Middleman pricing algorithms, Haversine geospatial math, voice parser
│   └── security.test.ts         # SQLi detection, XSS neutralization, number sanitization, SIEM, rate limiter
└── src/
    ├── main.tsx                 # React DOM mount point wrapping App in AgridirectProvider
    ├── App.tsx                  # Top-level shell: hash/route handling, role shells, navigation headers
    ├── index.css                # Global Tailwind directives and mobile scrollbar styles
    ├── types/
    │   └── agridirect.ts        # Canonical TypeScript interfaces (User, Product, Order, Pool, Report, SOC)
    ├── context/
    │   └── AgridirectContext.tsx# Unified global state machine: auth, orders, pools, reports, sync
    ├── data/
    │   └── seedData.ts          # Authentic Karnataka demo seed data (Ramesh Gowda, Hubballi farms, crops)
    ├── i18n/
    │   └── translations.ts      # Exhaustive trilingual translation dictionary (en, hi, kn)
    ├── services/
    │   ├── supabase.ts          # Supabase client factory (loads VITE_ keys, zero hardcoded secrets)
    │   ├── googleAuth.ts        # Official Google Identity Services (GIS) OAuth 2.0 Web Client
    │   └── geminiVerification.ts# Multimodal crop verification with local forensic fallback engine
    ├── utils/
    │   ├── pricing.ts           # Middleman pricing uplift formula, Haversine distance & delivery rates
    │   ├── voiceParser.ts       # Multilingual voice parser for English, Hindi, and Kannada speech
    │   └── security.ts          # SOC telemetry, brute-force rate limiter, SQLi & XSS sanitizers
    ├── components/
    │   └── ReportModal.tsx      # Platform grievance reporting modal with evidence photo upload
    └── apps/
        ├── auth/
        │   ├── AuthPage.tsx     # Sign-in / registration gateway: Google OAuth + phone credentials
        │   └── LoadingScreen.tsx# Animated transition splash screen
        ├── buyer/
        │   ├── BuyerApp.tsx     # Consumer hub: tabs for Catalog, Group Pools, Orders & E-Receipts
        │   ├── ProductCard.tsx  # Product card: uplift stats, trilingual copy, quick checkout triggers
        │   ├── ProductDetailsModal.tsx # Full product modal with high-res photo, specs, and stock
        │   ├── CheckoutModal.tsx# Checkout wizard: normal direct buy vs. group pool participation
        │   ├── GroupPoolsBoard.tsx     # Neighborhood bulk pool aggregation board & progress trackers
        │   ├── BuyerOrdersView.tsx     # 24-hour inspection timer countdown & dispute filing triggers
        │   └── EReceiptModal.tsx       # Printable official transaction receipt with escrow ID
        ├── seller/
        │   ├── SellerApp.tsx    # Farmer portal: inventory, revenue, active pools, delivery approvals
        │   ├── VoiceProductModal.tsx   # Voice-assisted and manual crop listing wizard with middleman bounds
        │   ├── DeliveryRequests.tsx    # Farmer review desk for home delivery logistics approval
        │   └── FarmerPoolsView.tsx     # Direct view of community pools linked to farmer stock
        └── admin/
            ├── AdminApp.tsx     # Directorate hub: state impact KPIs, orders, users, escrow, SOC console
            ├── AdminLoginPage.tsx      # Admin authentication portal with rate-limit lockouts
            ├── AdminOrdersView.tsx     # Master ledger of all orders across the state
            ├── AdminUsersView.tsx      # Directory of all registered farmers and consumers
            ├── AdminReportsBanner.tsx  # Priority grievance banner and resolution desk
            ├── KycVerification.tsx     # Farmer land record (RTC) verification toggle queue
            ├── EscrowLedger.tsx        # 24h escrow dispute arbitration and fund release desk
            ├── ShelfLifeAudit.tsx      # Non-perishable compliance audit (shelf life >= 3 months)
            └── SocAuditLedger.tsx      # Real-time SOC SIEM threat stream & attack simulation sandbox
```

---

## 4. Canonical Domain Models ([`src/types/agridirect.ts`](./src/types/agridirect.ts))

### User Model
```typescript
export interface User {
  id: string;
  role: 'FARMER' | 'BUYER' | 'ADMIN';
  name: string;
  phone: string;
  username?: string;
  password?: string;
  preferredLanguage: 'en' | 'hi' | 'kn';
  locationName: string;
  pincode: string;
  lat: number;
  lng: number;
  kycDocumentId?: string; // e.g., 'KA-RTC-2026-9812'
  isVerified: boolean;    // true for verified farmers and buyers
  avatarUrl?: string;
  authProvider?: 'LOCAL' | 'GOOGLE';
}
```

### Product Model
```typescript
export interface Product {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  farmerVerified: boolean;
  category: 'PEANUTS_OILSEEDS' | 'PULSES_DALS' | 'GRAINS_MILLETS' | 'DRY_SPICES';
  title: { en: string; hi: string; kn: string };
  description: { en: string; hi: string; kn: string };
  photoUrl: string;
  harvestMonthYear: string;
  qualityGrade: 'GRADE_A_BOLD' | 'GRADE_B_MEDIUM' | 'EXPORT_PREMIUM';
  shelfLifeMonths: number; // MUST be >= 3
  availableStockKg: number;
  wholesaleBenchmarkPerKg: number;
  marketRetailBenchmarkPerKg: number;
  normalPricePerKg: number;
  bulkPricePerKg: number;
  bulkMinQuantityKg: number;
  bulkMaxQuantityKg: number;
  pickupLocationName: string;
  pickupPincode: string;
  pickupLat: number;
  pickupLng: number;
  homeDeliveryAvailable: boolean;
  deliveryBaseFee: number;
  deliveryRatePerKm: number;
  deliveryRatePerKg: number;
  maxDeliveryRadiusKm: number;
  isApprovedByAdmin: boolean;
  isAiVerified?: boolean;
}
```

### Order & 24h Escrow State Machine
```typescript
export type OrderStatus =
  | 'ESCROW_HELD'                   // Funds locked in escrow upon placement
  | 'AWAITING_POOL_COMPLETION'      // Group order waiting for pool threshold
  | 'CONFIRMED_PREPARING'           // Farmer acknowledged order
  | 'READY_FOR_PICKUP'              // Available at farm gate
  | 'OUT_FOR_DELIVERY'              // Farmer en route
  | 'DELIVERED_INSPECTION_WINDOW'   // 24-hour buyer quality inspection clock running
  | 'COMPLETED_RELEASED_TO_FARMER'  // Payout settled to farmer
  | 'DISPUTED_FROZEN'               // Escrow frozen pending admin arbitration
  | 'REFUNDED_TO_BUYER';            // Funds returned to buyer
```

---

## 5. Security Operations Center (SOC) & Defense Architecture

The application has been hardened to enterprise standards in [`src/utils/security.ts`](./src/utils/security.ts):

### 1. Zero-Secret Posture
* **No Hardcoded Secrets:** Completely clean of credentials. Git commit history has been audited with `git log -p` to verify zero residual keys.
* **Client Key Isolation:** Frontend only reads `VITE_SUPABASE_ANON_KEY` and `VITE_GOOGLE_CLIENT_ID`. All private service-role keys are strictly quarantined to server environments.

### 2. Content Security Policy (CSP) & Anti-Framing Headers
Configured in [`index.html`](./index.html) and [`vite.config.ts`](./vite.config.ts):
```html
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self' 'unsafe-inline' https://accounts.google.com;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: blob: https://images.unsplash.com https://accounts.google.com;
  connect-src 'self' https://*.supabase.co https://generativelanguage.googleapis.com https://accounts.google.com;
  frame-src 'self' https://accounts.google.com https://sketchfab.com;
  object-src 'none';
  base-uri 'self';" />
```
* `X-Frame-Options: DENY` (blocks clickjacking & malicious iframe embeddings).
* `X-Content-Type-Options: nosniff` (neutralizes MIME confusion exploits).
* `Referrer-Policy: strict-origin-when-cross-origin` (prevents path/credential leakage).

### 3. Brute-Force Password Spraying & Credential Stuffing Guard
* Tracks failed attempts per identity across a 15-minute sliding window.
* **Trigger:** Exceeding **5 failed attempts** instantly enforces a **60-second security lockout**.
* Live timers prevent automated bot submissions on [`AdminLoginPage.tsx`](./src/apps/admin/AdminLoginPage.tsx) and [`AuthPage.tsx`](./src/apps/auth/AuthPage.tsx).

### 4. Deep SQLi & XSS Tautology Shield
* `inspectAndSanitizeText()` intercepts SQL injection tautologies (`' OR 1=1 --`), destructive stacked queries (`DROP TABLE`), and out-of-band data exfiltration (`UNION SELECT`) while preserving native Kannada and Hindi Unicode text.
* `inspectAndSanitizeUrl()` blocks `javascript:`, `vbscript:`, and malicious data URI schemes.
* `inspectAndSanitizeNumber()` clamps prices, quantities, and delivery fees against `NaN`, `Infinity`, negative numbers, and prototype pollution exploits.

### 5. Live SIEM Telemetry & Incident Sandbox
* All security events emit a structured `SocSecurityEvent` with unique tracking ID (`SOC-<timestamp>`), severity ranking (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), and action taken (`BLOCKED`, `SANITIZED`, `LOCKED_OUT`).
* Visible to State Administrators in **Admin Portal &rarr; SOC Threat Center** ([`SocAuditLedger.tsx`](./src/apps/admin/SocAuditLedger.tsx)). Includes an attack simulation sandbox and 1-click JSON export.

---

## 6. Business Logic, Mathematical & Geospatial Algorithms

All business math is located in [`src/utils/pricing.ts`](./src/utils/pricing.ts):

### 1. Dynamic Middleman Elimination Pricing
To ensure both farmers and buyers benefit, listing prices must fall within the middle-ground corridor between wholesale APMC benchmarks and supermarket retail rates:
$$\text{Wholesale APMC Benchmark} < \text{Suggested Bulk Price} < \text{Suggested Direct Price} < \text{Market Retail Benchmark}$$

* **Suggested Direct Consumer Price:**
  $$\text{Direct Price} = \text{Wholesale} + (\text{Retail} - \text{Wholesale}) \times 0.55$$
* **Suggested Community Bulk Price:**
  $$\text{Bulk Price} = \text{Wholesale} + (\text{Retail} - \text{Wholesale}) \times 0.35$$

### 2. Geospatial Haversine Distance Formula
Calculates great-circle distance between farmer farm gate $(\phi_1, \lambda_1)$ and buyer delivery address $(\phi_2, \lambda_2)$:
$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)$$
$$d = 2 R \cdot \arctan2\left(\sqrt{a}, \sqrt{1-a}\right) \quad (\text{where } R = 6371 \text{ km})$$

### 3. Delivery Fee Surcharge Formula
$$\text{Delivery Fee} = \text{Base Fee (₹25)} + (\text{Distance (km)} \times ₹2.5/\text{km}) + (\text{Weight (kg)} \times ₹0.5/\text{kg})$$

### 4. Community Bulk Pool Proportional Fee Split
When $N$ neighbors participate in a bulk-buying pool, delivery costs are distributed in exact proportion to their pledged quantity:
$$\text{Participant Delivery Share} = \text{Total Pool Delivery Fee} \times \left(\frac{\text{Participant Pledged Quantity (kg)}}{\text{Target Pool Quantity (kg)}}\right)$$

---

## 7. Multilingual Speech Recognition & AI Vision Verification

### Multilingual Farmer Voice Parser ([`src/utils/voiceParser.ts`](./src/utils/voiceParser.ts))
Processes spoken transcripts from the Web Speech API in three languages:
* **English:** `"I want to sell 150 kg of groundnuts bold kernel grade A harvested this month"`
* **Hindi (हिन्दी):** `"मेरे पास 200 किलो तूर दाल है साफ़ की हुई"`
* **Kannada (ಕನ್ನಡ):** `"ನನ್ನ ಹತ್ತಿರ 80 ಕೆಜಿ ಬ್ಯಾಡಗಿ ಮೆಣಸಿನಕಾಯಿ ಇದೆ"`
Extracts category (`PEANUTS_OILSEEDS`, `PULSES_DALS`, `DRY_SPICES`), quantity in kilograms, and quality grade.

### AI Image Authenticity & Forensics ([`src/services/geminiVerification.ts`](./src/services/geminiVerification.ts))
Protects against fake or AI-generated harvest photos (Midjourney, DALL-E, Stable Diffusion, Flux):
1. **Local Forensic Engine (`detectAiForensicsLocal`):** Inspects binary metadata headers, calculates 3x3 Laplacian edge gradients, and analyzes mid-tone color saturation. AI diffusion models exhibit unnaturally low noise floors and hyper-saturation (>46%).
2. **Google Gemini Multimodal Vision API:** If configured, sends an inline base64 image payload to `gemini-2.5-flash-image` to inspect agricultural authenticity and return forensic scores.

---

## 8. Automated Test Specifications (34/34 Passing)

Run with: `npm test`

```text
tests/
├── blackbox.test.ts (11 tests)
│   ├── Commodity Shelf-Life Protocol (accepts >= 3 months; rejects < 3 months)
│   ├── Order Quantity Boundary Conditions (1 kg min to available stock max)
│   ├── Community Bulk-Buy Pool State Machine (transitions OPEN -> LOCKED_CONFIRMED)
│   └── 24-Hour Quality Escrow Lifecycle (ESCROW_HELD -> DISPUTED_FROZEN -> payout release)
│
├── security.test.ts (11 tests)
│   ├── SQL Injection Tautology, Stacked Queries, and UNION SELECT detection
│   ├── Blind timing attack detection (pg_sleep, benchmark)
│   ├── Cross-Site Scripting (XSS) neutralization (javascript:, vbscript:, null-bytes)
│   ├── Numeric boundary clamping (NaN, Infinity, negative values clamped)
│   ├── Prototype pollution defense
│   ├── SOC SIEM telemetry generation and structured logging
│   └── Brute-Force Rate Limiter (enforces 60s lockout after 5 consecutive failed logins)
│
└── whitebox.test.ts (12 tests)
    ├── Dynamic Pricing corridor verification (wholesale < bulk < direct < retail)
    ├── Zero, inverted, and negative price boundary handling (no NaN)
    ├── Geospatial Haversine distance accuracy between Hubballi coordinates
    ├── Delivery fee calculation with base fee, distance, and weight surcharges
    ├── Community bulk pool proportional delivery fee splits
    └── Multilingual voice parsing for English, Hindi, and Kannada
```

---

## 9. Google OAuth 2.0 Web Client Details

* **Client ID:** `164502476414-2nvvdlo0bg8687jjf3rcqcu1lvte2a8j.apps.googleusercontent.com`
* **Library:** Official Google Identity Services GIS SDK (`https://accounts.google.com/gsi/client`).
* **Origin Requirements:**
  In [Google Cloud Console Credentials](https://console.cloud.google.com/apis/credentials), the following URIs must be configured under **Authorized JavaScript origins**:
  * `http://localhost:3000`
  * `http://localhost:5173`
  * `http://127.0.0.1:3000`
  * `https://chincholisatvik-coder.github.io` *(Production domain — no subpaths or trailing slashes)*

---

## 10. Rules & Instructions for Future AI Agents

When modifying or extending this repository, adhere strictly to these rules:

1. **Maintain Zero-Secret Hygiene:** Never commit secrets, service-role keys, or GCP credentials to source files. All keys must be loaded via `import.meta.env` with safe empty string fallbacks.
2. **Preserve Trilingual Localization:** When adding new UI text, always update [`src/i18n/translations.ts`](./src/i18n/translations.ts) with entries for `en`, `hi`, and `kn`. Use `t('keyName')`.
3. **Preserve the 24-Hour Escrow State Machine:** Never allow direct unescrowed payments. All orders must originate in `ESCROW_HELD` and transition strictly through inspection windows or arbitration.
4. **Pass All Sanitizers on Inputs:** Route text through `inspectAndSanitizeText()`, URLs through `inspectAndSanitizeUrl()`, and numbers through `inspectAndSanitizeNumber()` to ensure SOC SIEM telemetry remains functional.
5. **Run the Full Test Suite:** Always execute `npm test` and `npm run build` after editing TypeScript or JSX files to ensure 34/34 tests pass with zero compilation errors.
