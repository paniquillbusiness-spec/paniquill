# 🧠 PANIQUILL MENTAL WELLNESS PLATFORM
## Complete Website Development & Delivery Blueprint
**Prepared for:** Tejaswini (Founder & Owner, Paniquill)  
**Document Version:** 2.0 (Production Roadmap)  
**Classification:** Confidential & Approved Technical Plan  

---

## 1. Executive Summary

Paniquill is being engineered as a unified, production-ready mental wellness ecosystem for India. It integrates physical self-care products, digital therapeutic tools, an AI companion, and licensed professional therapy into one cohesive, beautifully designed digital sanctuary.

### The 4 Core Pillars of the Platform:
1. **Curated E-Commerce Store:** Selling the Paniquill Anxiety Management Journal (90-day guided journal, tagline *"Turning Panic Into Pages"*), the *"Care in a Box"* gift box, bundles, and wellness accessories with GST-compliant invoicing, national courier fulfillment (Shiprocket), and automated returns.
2. **Encrypted Digital Journal Hub:** A private member area featuring the GAD-7 Anxiety Meter, Mood Mirror, daily guided Reflection Prompts, and long-form journaling—secured with zero-knowledge AES-256 encryption.
3. **AI Mental Health Companion:** An empathetic, context-aware companion chat (powered by Claude 3.5 Haiku) equipped with two-tier crisis safety filters and immediate AASRA / iCall helpline escalation.
4. **Therapy Marketplace & Google Meet Sessions:** A verified directory of mental health professionals with live slot scheduling, automated Google Calendar invitations, integrated Google Meet video sessions, and automated month-end financial settlements.

---

## 2. Technology & Architecture Choice (Explained Simply)

To ensure the website is **ultra-fast, extremely cost-effective, and easy to maintain without expensive proprietary software**, we have chosen a modern, standard web technology stack:

| Component | Technology | Why This Is Best for Paniquill |
| :--- | :--- | :--- |
| **User Interface (Frontends)** | **Next.js 14 (JavaScript)** | Provides instant page loads, top Google SEO rankings, beautiful mobile-first design, and zero complexity. |
| **Backend API Engine** | **Node.js + Express.js** | Handles high-speed requests, secure payments, and background automations reliably. |
| **Database** | **PostgreSQL + Prisma** | Bank-grade relational database ensuring zero data loss, safe transactions, and strict privacy. |
| **Fast Caching & Rate Limiting** | **Redis** | Prevents website crashes during high traffic surges and shields against bots and spam. |
| **Video Calling** | **Google Meet + Calendar API** | Zero extra video software cost; seamlessly sends Google Calendar invites with direct video links. |
| **Payment Gateway** | **Razorpay (India)** | Supports UPI, Credit/Debit cards, Netbanking, Wallets, and recurring subscription billing. |
| **Logistics & Tracking** | **Shiprocket** | Automated courier assignment (BlueDart, Delhivery, DTDC), label generation, and real-time tracking. |
| **Transactional Email** | **Brevo** | Reliable delivery of invoices, booking confirmations, and reminders straight to users' inboxes. |

> [!NOTE]
> **No Docker or complex container overhead is required.** All apps run directly on standard Node.js environments, keeping monthly hosting bills under ₹2,000 at launch.

---

## 3. The 3 Dedicated Portals

Instead of cramming everything into one cluttered dashboard, the platform is divided into **three clean, independent applications**:

```mermaid
flowchart TD
    A["🌐 1. Public Customer Website\n(paniquill.com)\nStore, Journal Hub, Therapy, Blog"] --> API["⚙️ Unified Secure Backend API\n(Node.js + PostgreSQL)"]
    B["🛡️ 2. Owner Admin Portal\n(admin.paniquill.com)\nShopify-Grade Orders, Products, Staff, Payouts"] --> API
    C["🩺 3. Therapist Portal\n(therapist.paniquill.com)\nSchedule, Sessions, Meet Link, Monthly Ledger"] --> API
```

### 1. Public Customer Website (`paniquill.com`)
* Accessible to visitors and registered members.
* Fast, elegant e-commerce shopping, secure checkout, private Journal Hub, AI companion chat, and therapy booking.

### 2. Owner & Operations Admin Portal (`admin.paniquill.com`)
* Exclusively for you (the owner) and your authorized team (support staff, content managers).
* Complete control over orders, inventory, therapist verification, customer tickets, discounts, and revenue.

### 3. Therapist Portal (`therapist.paniquill.com`)
* Dedicated workspace for verified therapists only.
* Therapists log in to set their weekly availability, view scheduled sessions, click to enter Google Meet, and view their monthly payout statement.
* **Strict Privacy Rule:** Therapists can *never* see other therapists' data or user personal journals.

---

## 4. Key Feature Deep-Dive

### 🛍️ A. Shopify-Grade E-Commerce System
* **Complete Product Management:** Support for titles, descriptions, image galleries, SKUs, product variants (size/scent), stock levels, and low-stock email alerts.
* **Streamlined Checkout:** Address form with instant Indian Pincode autofill, optional gift wrapping, and personalized gift notes.
* **Automated Payments & Webhooks:** Instant processing via Razorpay. Automatic detection of failed payments with automated recovery emails.
* **Automated Logistics (Shiprocket):** When an order is marked *Shipped*, the system auto-generates the courier AWB number, shipping label, and tracking link.
* **Real-Time Customer Tracking:** Customers can view the live progress of their package (Picked up → In Transit → Out for Delivery → Delivered).
* **Automated GST Invoices & Packing Slips:** Instant 1-click PDF download for GST-compliant invoices and packing slips (with prices hidden for gift orders).
* **Managed Returns & Refunds:** Customers can request returns with photos via their account; you review and approve refunds directly through Razorpay with one click.

---

### 🧘 B. Private Journal Hub & AI Companion
* **7-Day Free Trial:** New signups automatically receive 7 days of free access to digital wellness tools.
* **Anxiety Meter (GAD-7):** Scientifically validated 7-question anxiety assessment with automated scoring and reassuring guidance.
* **Mood Mirror:** Daily emoji mood logger with an annual color-coded visual calendar.
* **Daily Reflection Prompts:** Curated mental wellness prompts for guided self-reflection.
* **AI Companion (Paniquill Companion):** A warm, empathetic conversational assistant.
* **Two-Tier Crisis Safety Protocol:** If a user expresses severe acute distress or self-harm thoughts, the AI immediately pauses and provides verified helpline numbers (AASRA, iCall) and recommendations to book a professional therapist.
* **Zero-Knowledge Privacy:** Even site administrators *cannot* read users' private journal entries or personal chat logs.

---

### 🩺 C. Therapy Marketplace & Google Meet Integration
* **Curated Directory:** Patients filter therapists by mental health concern (anxiety, stress, relationships), language, and session fees.
* **Free 15-Minute Discovery Call:** Allows patients to meet a therapist briefly before committing to paid therapy (limited to 1 per therapist).
* **Live Slot Scheduling:** Real-time calendar holding selected slots for 10 minutes to prevent double-booking.
* **Google Meet Video Sessions:**
  1. Therapist links their Google account once via OAuth.
  2. Upon confirmed booking, the system **automatically creates a Google Calendar event**.
  3. A secure **Google Meet link** is instantly generated and attached to the calendar invite.
  4. Both patient and therapist receive email confirmations with `.ics` calendar attachments and WhatsApp reminders (24 hours and 1 hour before).
  5. At session time, both parties click **"Join Session"** to enter the Google Meet room.
* **Month-End Payout Settlement:** 
  * Patient fees are collected in Paniquill's Razorpay account upon booking.
  * The system automatically tracks the therapist's gross earnings, platform commission %, and net payable amount.
  * At the end of each month, you review the summary ledger in your Admin Portal and settle payouts with a single confirmation.

---

### 🛡️ D. Employee Management & Admin Security
* **Role-Based Access Control (RBAC):** Assign restricted roles to team members:
  * **Support Staff:** Can view orders, answer customer messages, and assist with shipping—cannot alter prices or view financial settings.
  * **Content Team:** Can write and publish blog posts and prompts—cannot view orders or customer data.
  * **Owner (You):** Full unrestricted access to payouts, staff permissions, and business settings.
* **Admin Two-Factor Authentication (2FA):** Google Authenticator codes required to access the admin portal.
* **Tamper-Proof Audit Trail:** Every sensitive action (order status change, refund, product edit) is permanently logged with the user's name and timestamp.
* **Automatic Inactivity Logout:** Admin sessions automatically lock after 2 hours of inactivity.

---

## 5. Therapist Onboarding & Legal Protection Flow

To protect the Paniquill brand and ensure high standards of care, therapist onboarding follows a strict 6-step verification pipeline:

```mermaid
sequenceDiagram
    autonumber
    actor T as Therapist
    participant Web as Application Form
    actor A as Admin (You)
    participant Sys as Platform System

    T->>Web: Submits Application (Qualifications, Degrees, Govt ID, Bank Details)
    Web->>A: Alerts Admin: "New Therapist Application Pending"
    A->>Sys: Verifies Certificates & Approves Application
    Sys->>T: Sends Welcome Email with Temporary Login Credentials
    T->>Sys: First Login: Mandatory Password Reset & Service Agreement Acceptance
    T->>Sys: Connects Google Account (Google Meet) & Sets Weekly Available Hours
    Sys->>Web: Profile Published to Live Public Directory
```

### Digital Therapist Service Agreement Covers:
* Agreed platform commission percentage.
* Monthly payout schedule and terms.
* Confidentiality obligations and compliance with India's **DPDP Act 2023**.
* Standards of professional conduct and cancellation rules.
* Non-solicitation (therapists cannot divert platform clients offline).

---

## 6. Step-by-Step Delivery Roadmap

| Phase | Milestone Name | What Will Be Delivered & Demonstrated | Target Timeline |
| :---: | :--- | :--- | :---: |
| **Phase 1** | **Foundation & Architecture** | Complete database setup, user registration, login, and 3 project skeletons. | Weeks 1 – 3 |
| **Phase 2** | **Shopify-Grade E-Commerce** | Product management, cart, checkout, Razorpay, Shiprocket AWB, and invoice downloads. | Weeks 4 – 7 |
| **Phase 3** | **Encrypted Journal Hub** | GAD-7 Anxiety Meter, Mood Mirror, daily prompts, and 7-day free trial. | Weeks 8 – 10 |
| **Phase 4** | **AI Companion & Crisis Guard** | Empathetic chat with Claude 3.5 Haiku, crisis trigger detection, and AASRA helpline injection. | Weeks 11 – 12 |
| **Phase 5** | **Blog CMS & SEO Engine** | SEO-optimized blog with admin rich-text editor, XML sitemaps, and WhatsApp sharing cards. | Weeks 13 – 14 |
| **Phase 6** | **Therapy & Google Meet** | Therapist directory, slot booking, Google Meet auto-links, and month-end payout ledger. | Weeks 15 – 18 |
| **Phase 7** | **Security & Admin Hardening** | 2FA for admin, staff roles, complete audit logging, and anti-crash rate limiting. | Weeks 19 – 20 |
| **Phase 8** | **Final Polish, Testing & Launch** | Mobile responsiveness audit (all screen sizes), speed optimization, and live launch. | Weeks 21 – 22 |

---

## 7. Monthly Infrastructure Cost Estimate

We have engineered this platform to keep fixed costs as low as possible during launch:

| Service | Provider | Purpose | Estimated Launch Cost |
| :--- | :--- | :--- | :--- |
| **App & Web Server** | Hostinger VPS / Railway | Runs website, admin, therapist portal & API | ₹499 – ₹1,700 / mo |
| **PostgreSQL Database** | Self-hosted or Cloud DB | Secure storage for orders, users & products | Included in server / ₹0 |
| **Security & CDN** | Cloudflare Free | Free SSL certificate, DDoS protection, WAF | ₹0 (Free forever) |
| **Media & File Storage** | Cloudflare R2 | Product images, therapist photos, invoices | ₹0 (10 GB free tier) |
| **Transactional Email** | Brevo | Invoices, welcome emails, booking alerts | ₹0 (300 emails/day free) |
| **Video Calling** | Google Meet | Online video consultations | ₹0 (Included with Google) |
| **Payment Gateway** | Razorpay | Online UPI, cards, netbanking payments | Pay-as-you-go (2% per txn) |
| **Courier & Shipping** | Shiprocket | Automated shipping label & tracking | Pay-per-shipment (charged to customer) |
| **AI Companion** | Anthropic Claude | Conversational AI chat engine | ~₹500 – ₹1,500 / mo (capped in admin) |
| **TOTAL ESTIMATED FIXED COST** | | | **₹1,500 – ₹3,200 / month** |

---

## 8. Client Decisions & Approvals Needed

To keep development moving without roadblocks, we need your confirmation on the following items over the coming weeks:

1. **Journal Hub Membership Pricing:**
   * Suggested options: **₹299/month** and **₹2,999/year** (or your preferred prices).
2. **Therapist Platform Commission %:**
   * Percentage Paniquill retains per session (industry standard: 15% to 25%, e.g., **20%**).
3. **Shiprocket Account:**
   * Create a free seller account at [shiprocket.in](https://www.shiprocket.in) to generate API credentials for shipping labels.
4. **Therapist Agreement Legal Review:**
   * Have a legal advisor review the draft service agreement before onboarding external therapists.

---

## 9. How You Can Track Progress Anytime

To give you complete visibility into the project's progress, we have provided an interactive Excel tracker located directly in your project folder:

📊 **`Paniquill_Client_Developer_Work_Tracker.xlsx`**

### What you will find inside:
* **Client Progress Dashboard:** A visual percentage breakdown of each module's completion.
* **Deliverables Verification Checklist:** Exact links (e.g., `http://localhost:3000/shop`) where you can test and approve features as they are built.
* **Weekly Update Log:** A detailed record of what was completed each week.
* **Decisions Tracker:** A central place to record your business decisions.

---

*This blueprint guarantees that Paniquill is built to the highest modern standards of speed, privacy, and commercial reliability.*
