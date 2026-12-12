# Farm Procurement and Multi-Farmer Order Matching System

A Final Year Project (FYP) web application that connects farmers, procurement officers, and suppliers through an intelligent order matching platform.

---

## Project Structure

```
farm-procurement-system/
├── frontend/        # React.js + Vite — User Interface
├── backend/         # Node.js + Express.js — REST API Server
├── database/        # SQL scripts for schema and seed data
└── README.md        # This file
```

---

## Technology Stack

| Layer      | Technology              | Version      |
|------------|-------------------------|--------------|
| Frontend   | React.js + Vite         | React 18+    |
| Backend    | Node.js + Express.js    | Node 22 LTS  |
| Database   | MySQL Community Server  | 8.0.46       |
| Runtime    | Node.js                 | v22.23.5 LTS |

---

## Getting Started

### Prerequisites
- Node.js v22 LTS (managed via nvm-windows)
- MySQL Server 8.0 (running on port 3300)
- npm v10+

### Run the Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend will be available at: http://localhost:5173

### Run the Backend
```bash
cd backend
npm install
npm run dev
```
Backend API will be available at: http://localhost:5000

---

## Environment Variables

Copy `.env.example` to `.env` in the backend folder and fill in your values:

```
PORT=5000
DB_HOST=127.0.0.1
DB_PORT=3300
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=farm_procurement_db
```

> Never commit your `.env` file to version control.

---

## Database

- Server: MySQL 8.0.46
- Port: **3300** (non-default — configured during setup)
- SQL schema scripts are located in the `/database` folder

---

## Project Information

- **Student:** Abishek Shrestha
- **Student ID:** 2548408
- **Institution:** Herald College Kathmandu
- **Program:** BSc (Hons) Computer Science
- **Supervisor:** TBD
- **Academic Year:** 2026–2027
