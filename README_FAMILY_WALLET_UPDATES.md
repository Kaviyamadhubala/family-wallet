# Family Wallet - updated project source

This archive contains the source files from your uploaded Family Finance Manager project with the Family Wallet updates applied.

## What changed
- The member landing screen after login now opens the Savings / Loans selector.
- Added Savings and Loans routes to the member navigation.
- Connected the Savings and Loans screens to the existing FastAPI service module and corrected their API URL prefixes.
- Added an Admin Savings page listing every member's monthly contribution and total saved amount.
- Added an Admin Loans page to the admin navigation and corrected its API URLs.
- Added the total interest card to the Admin Dashboard (five summary cards total).
- Admin member details now include loan balances and loan repayment history.
- Member removal from the admin screen now deactivates the account instead of permanently deleting the member and their financial history.

## Important
- The database file was intentionally not included. Keep your existing `backend/family_finance.db` file safe and make a backup before replacing project files.
- `venv`, `node_modules`, build output, caches, and `.env` files were excluded to keep the archive small.
- Review the code and test using a copy of your database before entering real member financial records.
- This is a development build. Before public deployment, restrict CORS origins, configure a secure secret key, and replace demo/test OTP behavior with a real SMS provider.

## Run locally

Backend terminal:
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

Frontend terminal:
```powershell
cd frontend
npm install
npm run dev
```

Frontend will normally open at `http://localhost:5173`.
Backend API docs: `http://127.0.0.1:8000/docs`.
