# Shayona Glass Decor HRMS

Human Resource Management System built with **React 19 + Redux Toolkit (RTK Query) + Tailwind CSS 4 + Radix UI** on the frontend and **Node.js + Express 5 + MySQL (`mysql2/promise`)** on the backend.

---

## Folder Structure

```text
shayona-hrms/
├── package.json
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js                     # Express middleware & route mounting
│       ├── server.js                  # DB initialization, seeding & HTTP listen
│       ├── config/
│       │   ├── db.js                  # MySQL pool, schema bootstrap & withTransaction()
│       │   ├── env.js                 # Environment config & validation
│       │   ├── theme.js               # Brand theme metadata
│       │   └── employeeMasterData.json
│       ├── models/                    # Parameterized MySQL queries (one file per table)
│       │   ├── UserModel.js
│       │   ├── ContractorModel.js
│       │   ├── EmployeeModel.js
│       │   └── ShiftRosterModel.js
│       ├── validators/                # Input normalization & validation rules
│       │   ├── contractorValidator.js
│       │   ├── employeeValidator.js
│       │   └── rosterValidator.js
│       ├── middlewares/               # Auth, validation & central error handler
│       │   ├── authMiddleware.js
│       │   ├── validateMiddleware.js
│       │   └── errorHandler.js
│       ├── controllers/               # Request/response logic (Express 5 async)
│       │   ├── authController.js
│       │   ├── contractorController.js
│       │   ├── employeeController.js
│       │   └── rosterController.js
│       ├── routes/                    # URL to middleware/controller mapping
│       │   ├── authRoutes.js
│       │   ├── contractorRoutes.js
│       │   ├── employeeRoutes.js
│       │   └── rosterRoutes.js
│       └── utils/
│           ├── AppError.js
│           ├── authToken.js
│           └── response.js
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js                 # React Compiler + Tailwind 4 + /api proxy
    └── src/
        ├── main.jsx                   # Redux Provider root
        ├── App.jsx
        ├── app/
        │   └── store.js               # Redux Toolkit store
        ├── services/
        │   └── baseApi.js             # RTK Query baseApi (VITE_API_URL + credentials: 'include')
        ├── routes/
        │   ├── routeConfig.js         # Sidebar items & route IDs
        │   ├── ProtectedRoute.jsx     # Session verification & login gate
        │   └── AppRoutes.jsx          # State-based workspace routing
        ├── features/                  # Feature modules (RTK Query API + slice + UI)
        │   ├── auth/
        │   ├── contractors/
        │   ├── employees/
        │   └── rosters/
        ├── components/
        │   ├── ui/                    # Reusable Button, Input, Modal (Radix), DataTable, AlertBanner, Badge
        │   └── layout/                # AppLayout, Header, Sidebar, Footer
        ├── data/
        │   └── employeeMasterData.json
        └── utils/
            └── cn.js
```

---

## Setup Steps

### 1. Prerequisites
- Node.js 20+ (tested on Node 22)
- MySQL 8+ / 9+ running on `127.0.0.1:3306`

### 2. Backend Setup
```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit .env with your MySQL credentials and a strong JWT_SECRET
npm run dev
```
The backend initializes the `shayona_hrms` database, creates tables (`users`, `contractors`, `employees`, `shift_rosters`, `attendance_punches`), seeds initial user accounts (`users` table only) if empty, and starts on port `5000`.

### 3. Frontend Setup
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open `http://localhost:5173`. In development, Vite proxies `/api/*` requests to `http://localhost:5000`.

### 4. Useful Workspace Scripts (from root `shayona-hrms/`)
- `npm run dev:backend` — Start backend with `nodemon`
- `npm run start:backend` — Start backend with `node`
- `npm run migrate:backend` — Apply numbered MySQL migrations
- `npm run lint:backend` — Run ESLint across `backend`
- `npm run test:backend` — Run Jest + Supertest backend suite
- `npm run dev:frontend` — Start Vite dev server
- `npm run lint:frontend` — Run ESLint across `frontend`
- `npm run build:frontend` — Build production bundle

---

## Environment Variables (`.env.example`)

**`backend/.env.example`**
```env
PORT=5000
NODE_ENV=development
LOG_LEVEL=info
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
COOKIE_SAME_SITE=lax

MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=shayona_hrms

JWT_SECRET=replace-with-a-long-random-secret-key
JWT_EXPIRES_IN=1d

SEED_DEFAULT_USERS=false
DEFAULT_ADMIN_PASSWORD=
DEFAULT_HR_PASSWORD=
DEFAULT_EMPLOYEE_PASSWORD=

RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_LOGIN_MAX=10
RATE_LIMIT_API_MAX=300
```

**`frontend/.env.example`**
```env
# Optional: Leave empty in development to use the Vite /api proxy
VITE_API_URL=
```

---

## API Reference

All protected routes require a valid `shayona_token` `httpOnly` cookie set by login. Attendance access and write/delete operations across Employees, Contractors, and Shift Rosters are restricted to `admin` and `hr` roles (`403 Forbidden` for `employee`).

### System, Static Uploads & Auth (`/api`, `/uploads`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/` | Public | Root API status message |
| `GET` | `/api/health` | Public | Live MySQL `SELECT 1` ping & API status |
| `GET` | `/api/theme` | Public | Brand theme metadata |
| `GET` | `/uploads/employees/:file` | Public | Static uploaded employee photo assets |
| `POST` | `/api/auth/login` | Public (rate-limited) | Verify email/password (`bcryptjs`), set `httpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Public | Revoke token & clear `shayona_token` cookie |
| `GET` | `/api/auth/me` | Required | Return currently authenticated user |

### Contractors (`/api/contractors`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/contractors` | Required | List contractors (`?search=&activeOnly=true&limit=&offset=`) with employee counts |
| `GET` | `/api/contractors/:id` | Required | Get contractor by ID |
| `POST` | `/api/contractors` | Admin / HR | Create contractor (`zod` validation & unique code check) |
| `PUT` | `/api/contractors/:id` | Admin / HR | Update contractor & synced `employees.contractor_name` in transaction |
| `DELETE` | `/api/contractors/:id` | Admin / HR | Delete contractor (blocked with `409` if employees are assigned) |
| `GET` | `/api/contractors/:id/employees` | Required | List employees assigned to a contractor |
| `POST` | `/api/contractors/:id/employees` | Admin / HR | Assign employees (`{ employeeIds: [] }`) to contractor |
| `DELETE` | `/api/contractors/:id/employees/:employeeId` | Admin / HR | Unassign employee from contractor |

### Employees (`/api/employees`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/employees` | Required | List employees (`?search=&status=&page=&limit=&offset=`; heavy `photo` field excluded) |
| `GET` | `/api/employees/master-options` | Required | Return master dropdown & state/city reference options |
| `GET` | `/api/employees/:id` | Required | Get full employee details by ID (including `photo` path) |
| `POST` | `/api/employees` | Admin / HR | Create employee (`application/json` or `multipart/form-data` with `photo`) |
| `PUT` | `/api/employees/:id` | Admin / HR | Update employee (`application/json` or `multipart/form-data` with `photo`) |
| `DELETE` | `/api/employees/:id` | Admin / HR | Delete employee record & remove uploaded photo file |
| `POST` | `/api/employees/bulk-delete` | Admin / HR | Bulk delete (`{ ids: [] }`) & clean up uploaded photo files |
| `POST` | `/api/employees/import` | Admin / HR | Transactional batch CSV import (`{ employees: [] }`) |

### Shift Rosters (`/api/rosters`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/rosters` | Required | Fetch overrides (`?year=&month=` or `?startDate=&endDate=&limit=&offset=`) |
| `POST` | `/api/rosters` | Admin / HR | Transactional upsert for single date or date range (max 62 days) |
| `DELETE` | `/api/rosters/:id` | Admin / HR | Remove roster override by ID |
| `DELETE` | `/api/rosters` | Admin / HR | Remove roster override by `?employeeId=&date=` |

### Attendance (`/api/attendance`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/attendance?date=YYYY-MM-DD` | Admin / HR | Daily employee punch summary with search and pagination |
| `GET` | `/api/attendance/punches?employeeId=&date=YYYY-MM-DD` | Admin / HR | List an employee's individual punch records for a date |
| `PATCH` | `/api/attendance/punches/:punchId` | Admin / HR | Edit an individual punch (`{ date, time }`) |
| `DELETE` | `/api/attendance/punches/:punchId` | Admin / HR | Delete an individual punch |
| `DELETE` | `/api/attendance/punches/pair?punchInId=&punchOutId=` | Admin / HR | Delete two consecutive punches as an In/Out pair |
| `DELETE` | `/api/attendance/punches?employeeId=&date=YYYY-MM-DD` | Admin / HR | Delete all punches for one employee on the selected date |
| `GET` | `/api/attendance/template?date=YYYY-MM-DD` | Admin / HR | Download an Excel template prefilled with all employees and formulas for break times |
| `POST` | `/api/attendance/import-workbook` | Admin / HR | Import punch times from the downloaded `.xlsx` attendance template |
| `POST` | `/api/attendance/import` | Admin / HR | Import a multipart CSV (`attendanceCsv`) with mapped employee/timestamp columns; supports employee code or swipe card, YMD/DMY/MDY dates, and ignores duplicate employee timestamps |
| `POST` | `/api/attendance/manual` | Admin / HR | Add up to four manual punch-in/out pairs for an employee/date; existing punches are retained and duplicate timestamps are ignored |

Attendance import keeps raw punch timestamps and summarizes each calendar day using the first and last punch. Invalid/unmatched rows are skipped and reported. Punches are stored as local device times; late/absence rules are not inferred.
The Attendance screen downloads an employee workbook for the selected date, including active, inactive, and resigned employees, four punch-in/out pairs, and formulas for first break-out, break-in, and total break duration. Fill the punch columns and upload the `.xlsx` workbook in Attendance; break formula columns are not imported. Workbook punches are labeled Excel, CSV imports Device, and manual entries Manual. Manual attendance supports up to four punch pairs, and a final check-out can be recorded on the next calendar day. In attendance punch management, HR/admin users can delete one punch, a consecutive In/Out pair, or all punches for the selected employee/date.

---

## How to Add a New Module (Example: Contractors)

Use `contractors` as the blueprint whenever adding a new module (for example `departments` or `banks`):

### Backend (`backend/src`)
1. **Schema**: Add your `CREATE TABLE IF NOT EXISTS ...` in `backend/src/config/db.js` inside `ensureSchema`.
2. **Model (`models/ContractorModel.js`)**: Export pure parameterized SQL helpers (`findAll`, `findById`, `create`, `update`, `remove`) using `getPool()` and `withTransaction()`.
3. **Validator & Middleware (`validators/contractorValidator.js`, `middlewares/validateMiddleware.js`)**: Normalize input, validate fields, and attach the cleaned object on `req` (throw `new AppError(msg, 400)` on failure).
4. **Controller (`controllers/contractorController.js`)**: Write clean `async` handlers without `try/catch` (Express 5 automatically forwards errors to `errorHandler`). Return responses using `sendSuccess(res, { ... })`.
5. **Routes (`routes/contractorRoutes.js`)**: Map URL paths to `requireAuth`, param/body validators, and controller handlers, then mount in `app.js` (`app.use("/api/contractors", contractorRoutes)`).

### Frontend (`frontend/src`)
1. **Cache Tag (`services/baseApi.js`)**: Add your tag (e.g. `'Contractor'`) to `tagTypes`.
2. **RTK Query API (`features/contractors/contractorApi.js`)**: Inject `get*` (`providesTags`) and mutation (`invalidatesTags`) endpoints into `baseApi`.
3. **Feature UI (`features/contractors/`)**:
   - Build the page (`ContractorsPage.jsx`) managing loading, error (with `onRetry`), and empty states.
   - Reuse shared primitives from `components/ui/` (`DataTable`, `Modal`, `Input`, `Button`, `AlertBanner`, `Badge`).
   - Keep form & modal open/close state local inside the feature components.
4. **Navigation (`routes/routeConfig.js` & `routes/AppRoutes.jsx`)**: Add your route ID to `ROUTES` & `SIDEBAR_GROUPS`, and render your page in `AppRoutes.jsx`.
