# 🛡️ Security Policy & SOC Architecture — Agridirect

## 1. Supported Versions

| Version | Supported | Status |
| :--- | :--- | :--- |
| `1.0.x` | ✅ Yes | Production-hardened with active SOC SIEM telemetry |
| `< 1.0.0` | ❌ No | Deprecated / Development |

---

## 2. Reporting a Security Vulnerability

We prioritize the security of farmers, buyers, and state administrators. If you discover a security vulnerability or weakness within Agridirect:

1. **Do not disclose publicly:** Do not open a public GitHub Issue for security vulnerabilities.
2. **Contact:** Email the security team directly at `chincholisatvik@gmail.com` with the subject tag `[SECURITY ALERT] Agridirect Vulnerability`.
3. **Include details:**
   * Step-by-step reproduction steps or Proof of Concept (PoC).
   * Impact analysis (e.g., potential unauthorized escrow access, injection vector).
   * Relevant HTTP payloads or affected components.
4. **Response SLA:** We acknowledge all critical and high-severity reports within **24 hours** and aim to deploy patches within **72 hours**.

---

## 3. Defensive Controls & SOC Posture

Agridirect has been hardened with the following active defenses:

### Zero-Secret Architecture
* All sensitive Google Cloud service account keys and Supabase service-role keys are strictly segregated from the client bundle.
* All Git commit history is audited and purged of credentials.

### Content Security Policy (CSP) & Defense-in-Depth
* Enforces strict `Content-Security-Policy` prohibiting arbitrary third-party script execution.
* Enforces `X-Frame-Options: DENY` to eliminate clickjacking and UI redress attacks.
* Strict `Referrer-Policy: strict-origin-when-cross-origin` to prevent query string leakage.

### Brute-Force Rate Limiting
* Sliding-window rate limiting on all authentication interfaces (`src/utils/security.ts`).
* Automatically enforces a **60-second security lockout** after **5 consecutive failed attempts**.

### Injection & Boundary Shields
* SQL injection scanner intercepts tautology, union select, and stacked query patterns.
* HTML/XSS sanitizer neutralizes script tags, inline event handlers, and `javascript:` protocols.
* Financial parameter clamping prevents negative quantities, `NaN`, and integer overflows.

### Live SOC Threat Center & SIEM
* Built-in real-time security event monitor in the Admin portal (`src/apps/admin/SocAuditLedger.tsx`).
* Logs and categorizes threats with structured event IDs, severity rankings, and 1-click JSON export capabilities.
