# Invobill — Professional Invoicing for Freelancers & Small Businesses in India

Invobill is a blazing-fast, mobile-first invoice generator and billing SaaS designed for Indian freelancers, consultants, tutors, tailors, photographers, home bakers, and growing small businesses. It features instant PDF exports, zero-watermark pro tiers, GST calculations (CGST/SGST/IGST + HSN/SAC), scannable NPCI UPI QR codes, secure Razorpay checkout, and an enterprise-grade Admin Panel with real-time Firestore synchronization.

---

## 1. Project Folder Structure

```text
├── server.ts                       # Express backend server with Vite middleware integration
├── server/                         # Backend routes, billing store, and admin ops handlers
│   ├── adminOpsRoutes.ts           # Admin panel analytics, visitors, and CMS routes
│   ├── adminOpsStore.ts            # Server-side persistent ops & visitor analytics store
│   ├── billingRoutes.ts            # Razorpay order, verification & webhook handlers
│   └── billingStore.ts             # Server-side subscription, coupon & transaction store
├── src/                            # Frontend React Single Page Application (SPA)
│   ├── App.tsx                     # Main application layout and router controller
│   ├── main.tsx                    # React root entry point
│   ├── index.css                   # Tailwind v4 styles, custom shaders & theme variables
│   ├── firebase.ts                 # Firebase client SDK initialization & offline cache
│   ├── components/                 # UI components (Landing, Generator, Admin, Modals)
│   │   ├── admin/                  # Admin panel workspace & analytics views
│   │   ├── pages/                  # Public SEO pages, blog posts, and templates hub
│   │   └── icons/                  # Custom SVG & animated icons
│   ├── context/                    # React AuthContext & state management
│   ├── hooks/                      # Custom hooks (usePageMeta, etc.)
│   ├── services/                   # Client-side API and Firestore service layers
│   ├── utils/                      # Invoice math calculations, amount to words, UPI QR, error formatting
│   └── types/                      # TypeScript type definitions and Zod validation schemas
├── public/                         # Static assets, sitemap.xml, robots.txt
├── scripts/                        # Database seed and prerender scripts
├── firebase-blueprint.json         # Firestore database schema blueprint
├── firestore.rules                 # Least-privilege production Firestore security rules
├── vercel.json                     # Vercel deployment routing, rewrites, and security headers
└── package.json                    # Dependencies, scripts, and build configuration
```

---

## 2. Environment Variables

Create a `.env` file in the root directory (referencing `.env.example`):

```env
# Required for AI features / Gemini API calls (injected automatically in AI Studio)
GEMINI_API_KEY="your_gemini_api_key_here"

# App URL for self-referential links and callbacks
APP_URL="https://invobills.vercel.app"

# Master security PIN for Admin CMS & operations access
ADMIN_PIN="1234"

# Razorpay Payment Gateway Credentials
RAZORPAY_KEY_ID="rzp_test_..."
RAZORPAY_KEY_SECRET="..."
RAZORPAY_WEBHOOK_SECRET="..."
VITE_RAZORPAY_KEY_ID="rzp_test_..."

# Automated Payment Receipt Emails (Resend)
RESEND_API_KEY="re_..."
RECEIPT_FROM_EMAIL="Invobill Billing <billing@invobills.vercel.app>"
```

---

## 3. Setup & Development Steps

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Run Development Server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## 4. Running Tests & Quality Checks

- **Run Unit Tests (Invoice Math & Calculations)**:
  ```bash
  npm test
  ```
- **Run Type-Check (TypeScript)**:
  ```bash
  npm run lint
  ```
- **Run Production Build**:
  ```bash
  npm run build
  ```

---

## 5. Deployment to Vercel

1. Push your repository to GitHub.
2. Import the project into [Vercel](https://vercel.com).
3. Configure the environment variables (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `ADMIN_PIN`, etc.) in Vercel Project Settings.
4. Deploy using the default build command (`npm run build`). Vercel will automatically serve static frontend assets and mount the Express backend server via `vercel.json` and `dist/server.cjs`.
