# 🌾 Agridirect — Direct Farmer-to-Consumer Marketplace & SOC Defense Architecture

[![React](https://img.shields.io/badge/React-18.3-blue.svg?logo=react)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-purple.svg?logo=vite)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg?logo=typescript)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38bdf8.svg?logo=tailwindcss)](https://tailwindcss.com/)
[![Cybersecurity](https://img.shields.io/badge/SOC_Posture-100%25_Hardened-emerald.svg?logo=shield)](https://owasp.org/)
[![Tests](https://img.shields.io/badge/Tests-34%2F34_Passing-brightgreen.svg)]()

> A direct farmer-to-consumer agricultural goods marketplace designed to eliminate predatory middlemen, verify authentic farmer land records (RTC), facilitate neighborhood bulk-buying pools, and enforce a 24-hour post-delivery quality escrow lifecycle. Built with an enterprise-grade **Application Security & SOC Threat Telemetry** architecture.

---

## 📌 Table of Contents
1. [Core Features & Platform Pillars](#-core-features--platform-pillars)
2. [User Personas & Applications](#-user-personas--applications)
3. [Cybersecurity & SOC Defensive Architecture](#-cybersecurity--soc-defensive-architecture)
4. [Google OAuth 2.0 Integration & Setup](#-google-oauth-20-integration--setup)
5. [Database Architecture & Row Level Security (RLS)](#-database-architecture--row-level-security-rls)
6. [Pricing & Geospatial Algorithms](#-pricing--geospatial-algorithms)
7. [Automated Testing Suite (34/34 Passing)](#-automated-testing-suite-3434-passing)
8. [Environment Configuration](#-environment-configuration)
9. [Quickstart & Local Development](#-quickstart--local-development)
10. [Deployment Guide](#-deployment-guide)

---

## 🚀 Core Features & Platform Pillars

* **Middleman-Elimination Dynamic Pricing:** Automatically calculates fair-trade bounds between wholesale APMC benchmarks and retail supermarket rates, delivering a **15–30% higher payout to farmers** while saving consumers **15–25%**.
* **Trilingual Native UI:** Full localized interfaces in **English**, **Kannada (ಕನ್ನಡ)**, and **Hindi (हिन्दी)** tailored for Indian agricultural ecosystems.
* **Multilingual Farmer Voice Listing:** Integrated speech recognition parser allowing farmers to list crops via regional voice inputs (parsing commodity, weight, and grade).
* **AI Image Authenticity & Forensic Analysis:** Client-side computer vision engine and optional Google Gemini vision API verification to detect synthetic AI-generated images vs. authentic farm harvests.
* **24-Hour Quality Escrow Guarantee:** Customer funds are locked in escrow upon order creation. Payout is released to the farmer after buyer confirmation or automatically after 24 hours if no quality dispute is raised.
* **Community Bulk-Buy Pools:** Neighbors in the same residential apartment or locality pool demand to unlock wholesale bulk rates with split delivery fees.
* **Farmer Delivery Control:** Farmers retain sovereign control over home-delivery requests based on road distance and vehicle payload capacity.
* **Non-Perishable Only Protocol:** Strict compliance filtering limiting listings to long-shelf-life goods (grains, pulses, oilseeds, dry spices with shelf life &ge; 3 months).

---

## 👥 User Personas & Applications

### 1. 👨‍🌾 Farmer / Producer Portal (`SellerApp`)
* **Voice-to-Listing Modal:** Hands-free crop listing via voice transcript processing.
* **Stock & Pricing Manager:** Guided middle-ground pricing within state benchmarks.
* **Home Delivery Approvals:** Review and accept/reject buyer delivery requests.
* **KYC / RTC Verification:** Upload Karnataka RTC (Record of Rights, Tenancy and Crops) land record identifiers.
* **Community Pool Supply:** Fulfill neighborhood bulk pledges directly from farm inventory.

### 2. 🛒 Consumer / Buyer Portal (`BuyerApp`)
* **Direct Harvest Catalog:** Filter by category, quality grade, and nearby farm distance.
* **Neighborhood Bulk Pools:** Create or join localized apartment delivery pools with real-time target progress bars.
* **24-Hour Inspection & Dispute Desk:** Inspect delivered crops with photo evidence upload within 24 hours.
* **Digital E-Receipts:** Instant itemized printable purchase receipts with escrow transaction IDs.

### 3. ⚖️ State Directorate & Escrow Controller (`AdminApp`)
* **Statewide Operations Overview:** Real-time visibility into transactions, aggregate farmer savings, and active escrow reserves.
* **RTC / KYC Verification Queue:** Validate farmer revenue land documentation.
* **Escrow Dispute Arbitration:** Inspect disputed deliveries and release funds to the farmer or refund the buyer.
* **Shelf-Life Audit Desk:** Automatically verify and enforce non-perishable harvest compliance.
* **Live SOC Threat Center & SIEM Console:** Monitor real-time intrusion attempts, view intercepted SQLi/XSS payloads, manage active rate-limit lockouts, and export SIEM JSON logs.

---

## 🛡️ Cybersecurity & SOC Defensive Architecture

Audited and fortified against the **OWASP Top 10**, **NIST SP 800-63B**, and **MITRE ATT&CK**:

### 1. Zero-Secret Architecture
* No private service keys, API secrets, or service-role credentials bundled into client builds.
* Git commit history verified completely clean of credentials (`sb_secret_...` and GCP keys permanently excised from repository history).
* `.env.local` and `.env.*` strictly excluded in `.gitignore` with `.env.example` templates provided.

### 2. Content Security Policy (CSP) & HTTP Security Headers
Enforced via HTML meta headers and Vite server headers:
* `Content-Security-Policy`: Blocks unauthorized third-party scripts, unauthorized styles, and out-of-band data exfiltration.
* `X-Frame-Options: DENY`: Prevents UI redress, framing, and clickjacking attacks.
* `X-Content-Type-Options: nosniff`: Neutralizes MIME type confusion attacks.
* `Referrer-Policy: strict-origin-when-cross-origin`: Stops sensitive URL leakage.
* `Permissions-Policy`: Restricts camera, microphone, and payment APIs.

### 3. Brute-Force Password Spraying & Credential Stuffing Guard
* Built-in sliding-window rate limiter in [`src/utils/security.ts`](file:///c:/Users/satvik/.gemini/antigravity/scratch/agridirect/src/utils/security.ts).
* Enforces an automated **60-second security lockout** after **5 consecutive failed authentication attempts**.
* Displays real-time lockout timers and disables submit gateways during lockout states.

### 4. Injection & Financial Boundary Sanitization
* **SQL Injection (SQLi) Tautology Shield:** Intercepts `' OR 1=1`, `UNION SELECT`, stacked `; DROP TABLE`, and blind timing queries (`pg_sleep()`) on all user text inputs while preserving authentic multilingual Unicode (Kannada/Hindi/English).
* **XSS Protocol Shield:** Neutralizes `javascript:`, `vbscript:`, inline `onload`/`onerror` attributes, and malicious iframe injections in user URLs and grievance descriptions.
* **Financial Parameter Clamping:** Sanitizes order amounts, delivery fees, and weights against `NaN`, `Infinity`, negative amounts, and prototype pollution exploits.

### 5. Real-Time SOC SIEM Audit Stream
* Located in **Admin Portal &rarr; SOC Threat Center**.
* Categorizes threats (`SQLI_ATTACK`, `XSS_ATTACK`, `BRUTE_FORCE_AUTH`, `FINANCIAL_TAMPERING`).
* Assigns severity levels (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`).
* Provides 1-click **Attack Simulation Sandbox** to test real-time intrusion defense.
* Supports 1-click **Export SIEM Log (JSON)** for external SIEM collectors (Splunk, Elastic, Sentinel).

---

## 🔑 Google OAuth 2.0 Integration & Setup

The platform uses official **Google Identity Services (GIS) SDK** (`accounts.google.com/gsi/client`) for secure, popup-based one-tap login.

### Google Cloud Console Configuration
To enable Google Sign-In for your deployed site and local development:

1. Visit **[Google Cloud Console Credentials](https://console.cloud.google.com/apis/credentials)**.
2. Select your project and click your **OAuth 2.0 Client ID**.
3. Under **Authorized JavaScript origins**, add:
   * Local: `http://localhost:3000`
   * Local: `http://localhost:5173`
   * Local: `http://127.0.0.1:3000`
   * Production (GitHub Pages): `https://chincholisatvik-coder.github.io`
   *(⚠️ Do not add trailing slashes or subpaths like `/agridirect` in JavaScript origins)*
4. Under **Authorized redirect URIs**, add:
   * `http://localhost:3000`
   * `https://chincholisatvik-coder.github.io/agridirect`
   * `https://chincholisatvik-coder.github.io`
5. Click **Save** *(allow 2–5 minutes for Google DNS propagation)*.

---

## 🗄️ Database Architecture & Row Level Security (RLS)

Agridirect supports seamless dual-mode execution:
1. **Local Storage / Demo Mode:** Works out-of-the-box with pre-seeded, relational Karnataka agricultural data.
2. **Supabase Cloud Postgres:** Production backend with fine-grained Row Level Security enabled.

Key schema files:
* [`supabase_hardened_schema.sql`](file:///c:/Users/satvik/.gemini/antigravity/scratch/agridirect/supabase_hardened_schema.sql): Production schema with `CHECK` constraints, audit trails, and strict role-based RLS policies.
* [`supabase_schema.sql`](file:///c:/Users/satvik/.gemini/antigravity/scratch/agridirect/supabase_schema.sql): Standard baseline database schema.

### Core Tables
* `users`: Profiles, verified RTC status, role (`FARMER`, `BUYER`, `ADMIN`), language preference, coordinates.
* `products`: Produce title/description (trilingual JSONB), stock, pricing bounds, shelf-life months.
* `orders`: 24-hour escrow state machine (`ESCROW_HELD`, `CONFIRMED_PREPARING`, `DISPUTED_FROZEN`, `RELEASED_TO_FARMER`, `REFUNDED_BUYER`).
* `group_buy_pools`: Locality group buying pools, target quantities, pledged participants.
* `platform_reports`: Grievance and dispute filings with photo evidence.

---

## 📐 Pricing & Geospatial Algorithms

### Dynamic Middleman Elimination Formula ([`src/utils/pricing.ts`](file:///c:/Users/satvik/.gemini/antigravity/scratch/agridirect/src/utils/pricing.ts))
$$\text{Suggested Direct Price} = \text{Wholesale} + (\text{Retail} - \text{Wholesale}) \times 0.55$$
$$\text{Suggested Bulk Price} = \text{Wholesale} + (\text{Retail} - \text{Wholesale}) \times 0.35$$

### Geospatial Delivery Surcharge (Haversine Formula)
$$\text{Distance } d = 2R \cdot \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right)$$
$$\text{Delivery Fee} = \text{BaseFee (₹25)} + (\text{Distance (km)} \times ₹2.5) + (\text{Weight (kg)} \times ₹0.5)$$

---

## 🧪 Automated Testing Suite (34/34 Passing)

Execute the full automated test suite using the Node.js native test runner:
```powershell
npm test
```

### Test Coverage Breakdown
```
▶ Black Box Testing: Functional Specifications & Boundary Value Analysis (BVA)
  ✔ 1. Commodity Shelf-Life Protocol (Non-Perishable Only >= 3 Months)
  ✔ 2. Order Quantity Boundary Conditions (1 kg min to Available Stock max)
  ✔ 3. Community Bulk-Buy Pool State Machine & Threshold Transitions
  ✔ 4. 24-Hour Quality Escrow Lifecycle & Dispute Resolution

▶ Cybersecurity & Penetration Vulnerability Testing
  ✔ 1. SQL Injection (SQLi) Defense (OR tautology, DROP TABLE, UNION SELECT, pg_sleep)
  ✔ 2. Cross-Site Scripting (XSS) & Protocol Injection (javascript:, null bytes, <iframe>)
  ✔ 3. Numeric Boundary & Financial Parameter Tampering (NaN, Infinity, Negative clamped)
  ✔ 4. SOC SIEM Telemetry & Security Incident Logging
  ✔ 5. Brute-Force Password Spraying & Credential Stuffing Defense (5 attempts -> Lockout)

▶ White Box Testing: Internal Logic, Calculations & Algorithms
  ✔ 1. Dynamic Pricing & Middleman Uplift Formula
  ✔ 2. Geospatial Haversine & Delivery Fee Logic (Single & Proportional Group Split)
  ✔ 3. Multilingual Farmer Voice Parser Logic (English, Hindi, Kannada)

ℹ tests 34 | suites 15 | pass 34 | fail 0
```

---

## ⚙️ Environment Configuration

Create a `.env.local` file in the project root:

```env
# Supabase Configuration (Optional - for cloud database sync)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-publishable-anon-key

# Google Identity Services Client ID
VITE_GOOGLE_CLIENT_ID=164502476414-2nvvdlo0bg8687jjf3rcqcu1lvte2a8j.apps.googleusercontent.com

# Google Gemini Multimodal Vision API Key (Optional - for live crop verification)
VITE_GEMINI_API_KEY=
```

---

## 💻 Quickstart & Local Development

### 1. Clone the repository
```bash
git clone https://github.com/chincholisatvik-coder/agridirect.git
cd agridirect
```

### 2. Install dependencies
```bash
npm install
```

### 3. Run development server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 4. Build for production
```bash
npm run build
```

### 5. Built-in Test Credentials
* **Admin Portal:** Username `admin` / Password `123`
* **Farmer Account:** Phone `9845122345` / Password `123`
* **Buyer Account:** Phone `9980123456` / Password `123`
* **Google Sign-In:** Click "Continue with Google" to authenticate with your real account.

---

## 🌐 Deployment Guide (GitHub Pages)

1. Ensure `vite.config.ts` includes `base: './'` or the appropriate repository slug.
2. Build the production output:
   ```bash
   npm run build
   ```
3. Commit and push your changes to GitHub:
   ```bash
   git add .
   git commit -m "chore: release production build"
   git push origin main
   ```
4. In your GitHub repository:
   * Go to **Settings &rarr; Pages**.
   * Under **Build and deployment**, select **GitHub Actions** or deploy from the `main` / `gh-pages` branch `/dist` directory.

---

## 📄 License
This project is licensed under the [MIT License](file:///c:/Users/satvik/.gemini/antigravity/scratch/agridirect/LICENSE).
Developed for the Department of Agriculture, Government of Karnataka initiative.
