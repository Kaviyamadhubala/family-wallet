# Family Wallet – குடும்ப பணப்பை

A bilingual Family Savings and Loan Management System designed to help family groups manage savings contributions, loan disbursements, repayments, and financial records.

## About the Project

Family Wallet is a web-based financial management application with separate Admin and Member experiences. It provides a simple interface in English and Tamil to make savings and loan management easier.

## Features

### Admin
- Admin login and dashboard.
- Member management.
- Savings contribution management.
- View individual member savings history.
- Loan disbursement management.
- Record principal repayments and interest payments separately.
- Track outstanding principal, interest, and total amount payable.
- View loan payment history.
- Financial reports and summaries.

### Member
- Member login.
- View personal savings details.
- View savings payment history.
- View loan details.
- Track outstanding loan principal and interest.
- View total amount payable.

### Other Features
- English and Tamil language support.
- Receipt and payment tracking.
- Database-backed financial records.
- Responsive web interface.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Database | SQLite |
| ORM | SQLAlchemy |
| API | REST API |

## Project Structure

```text
Family_Wallet/
│
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── models.py
│   │   ├── database.py
│   │   ├── main.py
│   │   └── seed.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── README.md
└── .gitignore
```

## How to Run the Project

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/family-wallet.git
cd family-wallet
```

### 2. Start the Backend

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

Backend API:

`http://127.0.0.1:8000`

API Documentation:

`http://127.0.0.1:8000/docs`

### 3. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite in your terminal.

## Screenshots

Screenshots of the application will be added here.

## Project Purpose

The main purpose of Family Wallet is to simplify financial record management for family savings groups through a user-friendly digital platform.

---

**Project:** Family Wallet – குடும்ப பணப்பை  
**Category:** Full-Stack Web Application  
**Status:** Under Development