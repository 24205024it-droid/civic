# CivicEye AI

**AI-Powered Intelligent Civic Issue Detection, Reporting and Resolution Platform**

CivicEye AI is a full-stack smart city web application enabling citizens to report public infrastructure issues with photographs and GPS coordinates. It integrates **Google Gemini Vision** (via the official `@google/genai` SDK) to identify issues, estimate severity, score priority, and recommend municipal departments. It also includes **Haversine + category/image-hash duplicate detection**, **interactive OpenStreetMap maps**, **role-based dashboards** (Citizen, Officer, Admin), **real-time MongoDB analytics**, and **AI before-and-after repair verification** with human admin approval.

---

## Project Folder Structure

```text
CivicEye-AI/
├── backend/
│   ├── config/          # DB connection, Cloudinary config, constants & routing map
│   ├── controllers/     # Auth, Complaints, AI, Admin, Departments, Notifications
│   ├── middleware/      # JWT auth, RBAC, Multer image validation, error handler
│   ├── models/          # User, Complaint, Department, Assignment, Notification, RepairVerification, Counter
│   ├── routes/          # REST API routes
│   ├── services/        # Gemini AI, duplicate detection, storage, department routing, notifications
│   ├── uploads/         # Local image uploads fallback directory
│   ├── utils/           # Geo/Haversine helpers and database seed script
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/  # Reusable UI, Badges, BrandLogo, Leaflet maps, ProtectedRoute
│   │   ├── context/     # AuthContext
│   │   ├── layouts/     # Responsive DashboardLayout
│   │   ├── pages/       # Landing, Auth, Citizen, Officer, Admin, Map, Notifications, Profile, Detail
│   │   ├── services/    # Axios API client and domain constants
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
└── README.md
```

---

## Installation Commands

Requires **Node.js 18+** and **MongoDB** (local Community Server or MongoDB Atlas).

```bash
# 1. Install backend dependencies
cd backend
npm install

# 2. Install frontend dependencies
cd ../frontend
npm install
```

---

## Environment Variable Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure:

| Variable | Description | Example / Default |
|---|---|---|
| `PORT` | Backend API port | `5000` |
| `NODE_ENV` | Environment (`development` or `production`) | `development` |
| `FRONTEND_URL` | Allowed CORS origin(s) | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/civiceye_ai` |
| `JWT_SECRET` | Secret for signing JWTs | *(long random string)* |
| `JWT_EXPIRES_IN` | JWT expiration duration | `7d` |
| `ENABLE_DEMO_AUTH` | Enables dev-only demo login buttons (`false` in production) | `true` |
| `GEMINI_API_KEY` | Google AI Studio API key (never exposed to frontend) | *(your key)* |
| `GEMINI_MODEL` | Supported Gemini multimodal model | `gemini-2.5-flash` |
| `DUPLICATE_RADIUS_METERS` | Haversine duplicate detection radius | `50` |
| `CLOUDINARY_CLOUD_NAME` | Optional Cloudinary cloud name | *(leave empty for local `/uploads`)* |
| `CLOUDINARY_API_KEY` | Optional Cloudinary API key | *(optional)* |
| `CLOUDINARY_API_SECRET` | Optional Cloudinary API secret | *(optional)* |

### MongoDB Configuration

- **Local MongoDB:** Start the MongoDB service and keep `MONGODB_URI=mongodb://127.0.0.1:27017/civiceye_ai`.
- **MongoDB Atlas:** Replace `MONGODB_URI` with your Atlas SRV connection string (`mongodb+srv://...`).

### Google Gemini Vision API Configuration

1. Generate an API key at [Google AI Studio](https://aistudio.google.com/).
2. Add it to `backend/.env`:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Restart the backend.
4. **Honest Fallback:** If `GEMINI_API_KEY` is missing, CivicEye AI does **not** fabricate AI results — it displays a clear configuration warning and allows citizens to submit complaints manually.

---

## Running Frontend & Backend

### Start Backend

```bash
cd backend
npm run seed   # Optional: server also ensures departments & dev demo accounts on startup
npm run dev    # Starts on http://localhost:5000
```

### Start Frontend

```bash
cd frontend
npm run dev    # Starts on http://localhost:5173 (proxies /api & /uploads to :5000)
```

---

## Development Demo Logins

When `NODE_ENV=development` and `ENABLE_DEMO_AUTH=true`, the login screen offers one-click dev demo access (or use these credentials directly):

| Role | Email | Password |
|---|---|---|
| **Citizen** | `citizen@civiceye.demo` | `DemoUser@123` |
| **Officer (Roads)** | `officer@civiceye.demo` | `DemoUser@123` |
| **Officer (Sanitation)** | `officer.sanitation@civiceye.demo` | `DemoUser@123` |
| **Admin** | `admin@civiceye.demo` | `DemoUser@123` |

> Set `ENABLE_DEMO_AUTH=false` and `NODE_ENV=production` before deploying to production.

---

## Key REST API Endpoints

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/profile`, `PUT /api/auth/profile`, `GET /api/auth/demo-accounts`, `POST /api/auth/demo-login`
- **Complaints:** `POST /api/complaints`, `GET /api/complaints`, `GET /api/complaints/my`, `GET /api/complaints/:id`, `PUT /api/complaints/:id/status`, `PUT /api/complaints/:id/department`, `PUT /api/complaints/:id/assign`, `POST /api/complaints/:id/support`, `POST /api/complaints/check-duplicate`, `GET /api/complaints/public-stats`
- **AI:** `GET /api/ai/status`, `POST /api/ai/analyze`, `POST /api/ai/verify-repair`
- **Admin:** `GET /api/admin/stats`, `GET /api/admin/analytics`, `GET /api/admin/officers`, `POST /api/admin/officers`, `GET /api/admin/verifications`, `PUT /api/admin/verifications/:id`, `GET /api/admin/settings`
- **Departments & Notifications:** `GET /api/departments`, `GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`
- **Health:** `GET /api/health`

---

## Implemented Features

- Full landing page with smart city visual, features, workflow, and live MongoDB stats strip.
- JWT authentication with `bcryptjs` password hashing, role-based authorization (`citizen`, `officer`, `admin`), protected routes, and dev demo login.
- Citizen dashboard, report issue wizard with JPG/PNG upload validation (<= 5 MB), browser Geolocation + draggable Leaflet picker, category/severity confirmation.
- Official `@google/genai` Gemini Vision integration (`backend/services/aiService.js`) with structured JSON validation, severity-aligned priority scoring, and honest unconfigured notice.
- Real duplicate detection using Haversine distance (`DUPLICATE_RADIUS_METERS`), category similarity, and SHA-256 image hashing with citizen support counts.
- Smart department routing for all 8 issue categories + admin reassignment.
- Admin dashboard with 6 live MongoDB KPIs, 4 Recharts visualizations, department analytics, officer creation & assignment, complaint management modal, repair verification review queue, and system health page.
- Officer dashboard showing strictly assigned complaints, status workflow (`Pending → In Progress → Resolved`), resolution notes, and after-repair photo uploads.
- Interactive OpenStreetMap issue map with color-coded severity pins and live filters.
- Bonus AI Before-and-After Repair Verification with mandatory human administrator approval.
- Persistent database notifications across submissions, assignments, supports, status updates, and verification reviews.
