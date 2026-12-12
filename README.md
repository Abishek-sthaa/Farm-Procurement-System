# Farm Procurement System

**Repository:** https://github.com/Abishek-sthaa/Farm-Procurement-System.git

## 1. Project Overview
Farm Procurement System (Farm Procurement and Multi-Farmer Order Matching Web Application) is a Final Year Project (FYP) web application designed to connect local farmers, restaurants/procurement buyers, and platform administrators in Nepal.

## 2. Project Purpose
- Provide a structured digital platform for farmer and restaurant onboarding in Nepal.
- Support secure role-based authentication and administrative oversight of registered accounts.
- Serve as the foundation for multi-farmer produce procurement and order matching workflows in upcoming development milestones.

> **Current Project Scope:** Account registration (Farmer & Restaurant), login authentication, MongoDB Atlas connection, and the Admin Dashboard (account overview, user status management, and activity logs) are implemented. Produce listings, procurement requests, and multi-farmer order matching features are planned for upcoming milestones on `development`.

---

## 3. Technology Stack

- **Frontend:** React.js (Vite), HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MongoDB Atlas with Mongoose

---

## 4. Repository Structure

```text
farm-procurement-system/
├── frontend/                     # React.js + Vite user interface
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── admin/            # Reusable Admin Dashboard components
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   └── UserPortal.jsx
│   │   ├── data/
│   │   │   └── nepalLocations.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/                      # Node.js + Express.js REST API
│   ├── config/
│   │   └── db.js                 # MongoDB Atlas connection helper
│   ├── middleware/
│   │   └── auth.js               # DB, auth token, and admin role guards
│   ├── models/
│   │   ├── ActivityLog.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   └── authRoutes.js
│   ├── scripts/
│   │   └── seedAdmin.js          # CLI admin account seeder
│   ├── utils/
│   │   └── authUtils.js          # Password hashing, tokens, and validation
│   ├── package.json
│   └── server.js                 # Express application entry point
├── database/                     # Database folder placeholder
│   └── .gitkeep
├── .gitignore
└── README.md
```

---

## 5. Branch Management Strategy

This repository uses two primary branches:

- **`main`** (Default & Stable Branch):
  - Holds the stable project baseline and approved milestone releases.
  - Protected from direct daily feature pushes; updates only via Pull Request merges from `development` (`development` → `main`).
- **`development`** (Active Working Branch):
  - Created from `main`.
  - All daily frontend, backend, database, authentication, API, and bug-fix commits are pushed here first.

---

## 6. Daily Development Workflow

1. Switch to `development`:
   ```bash
   git checkout development
   ```
2. Verify the current branch:
   ```bash
   git branch
   ```
3. Make changes in `frontend/` or `backend/`, then review them:
   ```bash
   git status
   ```
4. Commit and push to `development`:
   ```bash
   git add .
   git commit -m "Add descriptive feature or update"
   git push origin development
   ```
5. When a milestone is ready for release, open a Pull Request on GitHub from **`development` → `main`**, review the diff, and merge it.

---

## 7. Installation & Running Instructions

### Prerequisites
- Node.js v22 LTS and npm
- A MongoDB Atlas cluster connection string

### 1. Backend Setup
```bash
cd backend
npm install
```
Create a `backend/.env` file and set your own values (never commit `.env`):
```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/farm_procurement_db?retryWrites=true&w=majority
AUTH_SECRET=replace_with_a_strong_random_secret_key
ADMIN_NAME=System Administrator
ADMIN_BUSINESS=FarmProcure HQ
ADMIN_EMAIL=admin@farmprocure.local
ADMIN_PHONE=+9779800000000
ADMIN_PASSWORD=replace_with_strong_admin_password
```

*(Optional)* Seed the initial administrator account in MongoDB Atlas:
```bash
npm run seed:admin
```

Start the backend server (runs on `http://localhost:5000`):
```bash
npm run dev
```

### 2. Frontend Setup
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
The frontend runs at `http://localhost:5173`.
