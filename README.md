# Family Finance Manager / குடும்ப நிதி மேலாளர்
### Professional Bilingual Management Web Application for Family Self-Help Organizations

Inspired by Zerodha Kite's clean, minimalist, high-contrast dashboard experience, **Family Finance Manager** is built specifically for family members, self-help groups (SHGs / சுயஉதவி நிதி குழுக்கள்), and chit/savings collectives. It simplifies monthly installment tracking, loan principal & interest management, receipt generation, group chat, and administrative controls with a primary focus on non-technical and rural family members.

---

## 🌟 Key Features

1. **Default Language Tamil (தமிழ்) with Instant English Toggle**:
   - Everyday colloquial Tamil terminology: அசல் (Principal), வட்டி (Interest), மாத தவணை (Monthly installment), நிலுவை (Balance), ரசீது (Receipt), etc.
   - One-click language switch button in the top navigation bar.
2. **Kite-Inspired Visual Financial Dashboard**:
   - 8 Large-Typography Financial Metric Cards (உறுப்பினர் பெயர், கடைசி கட்டண தேதி, மாத தவணை, அசல் கடன், வட்டி, செலுத்திய மொத்த தொகை, மீதமுள்ள நிலுவை, அடுத்த தவணை நாள்).
   - Instant visual badges for Paid (Green), Upcoming (Amber), and Outstanding (Rose).
3. **Official Printable Payment Receipts**:
   - Verified receipts with organization seal, receipt number (`REC-YYYYMM-XXXX`), breakdown of principal and interest portions, payment mode, and authorized signatory.
   - Built-in one-click print and PDF generation (`window.print()`).
4. **Automated Interest & Principal Calculator**:
   - Automatic deduction of principal and calculation of monthly interest.
   - Prevents double counting with permanent audit log tracking.
5. **Role-Based Access Control (RBAC) & Security**:
   - Strict separation between Member and Admin roles.
   - Self-registered users start in `pending` approval status and cannot access the app until approved by the Admin.
   - Backend API endpoints enforce HTTP 403 Forbidden on unauthorized role attempts.
   - Passwords hashed using salted `bcrypt`. JWT bearer token authentication.
   - Mobile OTP password reset workflow.
6. **Communication & Announcements**:
   - Organization Group Chat for family announcements and group discussion.
   - End-to-end private chat between Members and Admin, or between approved members.
   - Inappropriate message reporting and admin moderation tools.
7. **Admin Executive Suite**:
   - Executive dashboard with total collections, loans, unpaid members list, and 6-month collection trend charts.
   - Member management: Approve/reject requests, add members, edit terms, view full dossier, reset passwords.
   - Payment management: Record payments with automatic interest split, edit transactions with audit trails.
   - Reports & Analytics: Export ledgers and monthly/annual collections to Excel (`.xlsx`).
   - Backup & Restore: Download full database snapshots in JSON format.
   - Step-by-step illustrated Help Center with direct Admin call/chat options.

---

## 📂 Project Architecture

```
family-finance-manager/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                   # FastAPI app, CORS, lifespan startup & routing
│   │   ├── database.py               # SQLAlchemy SQLite engine & sessionmaker
│   │   ├── models.py                 # Relational tables: User, Member, Account, Payment, Message, etc.
│   │   ├── schemas.py                # Pydantic validation & response schemas
│   │   ├── auth.py                   # Bcrypt password hashing & JWT token issuance
│   │   ├── dependencies.py           # get_current_user, require_admin, require_active_user, audit
│   │   ├── finance_service.py        # Automatic balance recalculation & receipt generator
│   │   ├── seed.py                   # Database seeder with realistic test data
│   │   └── routes/
│   │       ├── auth_routes.py        # Login, registration, OTP forgot-password
│   │       ├── user_routes.py        # User dashboard, financial breakdown, notifications
│   │       ├── payment_routes.py     # Payment ledger, receipt viewer, admin recording
│   │       ├── admin_routes.py       # Member CRUD, approval, password reset, Excel export
│   │       ├── message_routes.py     # Group & private chat, reporting, moderation
│   │       ├── report_routes.py      # Analytics summary & collection Excel export
│   │       └── setting_routes.py     # Org settings, audit logs, JSON database backup
│   ├── test_app.py                   # Complete integration test suite (10/10 tests passing)
│   ├── requirements.txt
│   └── run.py                        # Backend runner script (port 8000)
├── frontend/
│   ├── src/
│   │   ├── context/
│   │   │   ├── AuthContext.jsx       # Authentication state, login, logout, persistence
│   │   │   └── LanguageContext.jsx   # Tamil default dictionary & language toggle
│   │   ├── locales/
│   │   │   ├── ta.json               # Pure, colloquial Tamil translations
│   │   │   └── en.json               # English translations
│   │   ├── components/
│   │   │   ├── Navbar.jsx            # Top clean navigation with language & notification pills
│   │   │   ├── Sidebar.jsx           # Clean sidebar for User vs Admin navigation
│   │   │   ├── StatCard.jsx          # Kite-styled rounded metric cards with status badges
│   │   │   ├── ReceiptModal.jsx      # Printable official receipt with seal & print styling
│   │   │   └── NotificationBell.jsx  # Notification counter and dropdown drawer
│   │   ├── pages/
│   │   │   ├── Login.jsx             # Clean login with quick demo buttons & OTP reset
│   │   │   ├── Register.jsx          # Member registration with pending approval note
│   │   │   ├── UserDashboard.jsx     # 8 visual financial cards, status banner, recent payments
│   │   │   ├── PaymentHistory.jsx    # Filterable payment history and receipt modal
│   │   │   ├── FinancialDetails.jsx  # Principal vs Interest breakdown & progress bar
│   │   │   ├── Messages.jsx          # Group & private chat with reporting
│   │   │   ├── Help.jsx              # Illustrated step-by-step guides & Admin hotline
│   │   │   ├── Profile.jsx           # Member details and password update
│   │   │   └── admin/
│   │   │       ├── AdminDashboard.jsx# KPI cards, Recharts monthly trend, unpaid members
│   │   │       ├── MemberManagement.jsx # Approve/reject, add/edit, dossier, Excel export
│   │   │       ├── PaymentManagement.jsx# Collect payment, interest calculation, audit trail
│   │   │       ├── Reports.jsx       # Financial analytics and Excel (.xlsx) export
│   │   │       └── Settings.jsx      # Organization rules, announcement banner, backup
│   │   ├── App.jsx                   # Central layout and routing
│   │   ├── main.jsx
│   │   └── index.css                 # Tailwind CSS v4 + Kite custom classes & print rules
│   ├── package.json
│   └── vite.config.js
├── start_backend.bat                 # One-click Windows backend runner
└── start_frontend.bat                # One-click Windows frontend runner
```

---

## 🔑 Pre-seeded Accounts & Test Credentials

The database is pre-seeded with realistic members, loan amounts, installments, verified payments, and messages:

| Role | Username | Mobile Number | Password | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Admin (நிர்வாகி)** | `admin` | `9876543200` | `Admin@123` | Full access to members, collections, approvals, reports, and settings |
| **Member (கவிதா)** | `kavitha` | `9876543210` | `User@123` | Active member: Principal ₹1,00,000, 3 verified payments (paid this month) |
| **Member (முருகன்)** | `murugan` | `9876543212` | `User@123` | Active member: Principal ₹50,000, 2 verified payments |
| **Member (அனிதா)** | `anitha` | `9876543213` | `User@123` | Active member: Unpaid this month (shows in Admin Unpaid tracker) |
| **Pending (செல்வம்)** | `selvam` | `9876543211` | `User@123` | Pending registration (test admin approval/rejection workflow) |

---

## 🚀 How to Run Locally

### 1. Start the Backend (FastAPI)
Open a terminal in `backend/`:
```bash
# Optional: create virtualenv
python -m venv venv
venv\Scripts\activate   # on Windows

# Install dependencies (if not already installed)
pip install -r requirements.txt

# Run server
python run.py
```
Backend will start at **`http://localhost:8000`**.
API documentation is interactively available at **`http://localhost:8000/docs`**.

### 2. Start the Frontend (React + Vite)
Open a separate terminal in `frontend/`:
```bash
# Install dependencies (if not already installed)
npm install

# Start development server
npm run dev
```
Frontend will be available at **`http://localhost:5173`**.

---

## 🧪 Running Automated Tests

Run the backend integration test suite:
```bash
cd backend
python -m unittest test_app.py
```
All 10 tests test authentication, member registration, pending status checks, RBAC restrictions, admin dashboards, receipt generation, OTP password resets, and Excel exports.

---

## 🌐 Production Deployment Guide

### Option 1: Docker / Container Deployment
Create a `Dockerfile` for backend:
```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ ./app/
COPY run.py .
CMD ["python", "run.py"]
```
Build frontend with `npm run build` and serve static files via Nginx or Cloudflare Pages.

### Option 2: Linux VPS (Ubuntu + Nginx + Gunicorn/Uvicorn)
1. Point `DATABASE_URL` to PostgreSQL:
   ```bash
   export DATABASE_URL="postgresql://user:password@localhost:5432/family_finance"
   ```
2. Run FastAPI using Uvicorn via Systemd:
   ```bash
   gunicorn -w 4 -k uvicorn.workers.UvicornWorker app.main:app --bind 127.0.0.1:8000
   ```
3. Set Nginx reverse proxy:
   - `/api/` proxies to `http://127.0.0.1:8000`
   - `/` serves `frontend/dist/`
