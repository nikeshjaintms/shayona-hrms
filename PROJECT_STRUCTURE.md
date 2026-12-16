# Shayona Glass Decor HRMS — Project Structure

This document describes the current folder and file organization of **Shayona HRMS** (`d:\shayona-hrms`), covering the **Express 5 + MySQL (`mysql2`)** backend and **React 19 + Redux Toolkit (RTK Query)** frontend.

---

## High-Level Architecture

### Backend Flow (`backend/src/`)
```text
HTTP Request
  -> routes/          (URL mapping + route middleware)
  -> middlewares/     (authMiddleware, validateMiddleware)
  -> controllers/     (read req, call service/model, send res via asyncHandler)
  -> services/        (business logic, DTO mapping, multi-table transactions)
  -> models/          (pure BaseModel table/field definitions)
  -> config/db.js     (mysql2/promise pool & schema)
  -> middlewares/errorHandler.js (central AppError / MySQL error formatting)
```

### Frontend Flow (`frontend/src/`)
```text
main.jsx (Redux Provider)
  -> App.jsx
  -> routes/          (AppRoutes + ProtectedRoute + routeConfig)
  -> features/        (module API endpoints, slices, pages & feature components)
  -> services/baseApi.js (RTK Query base configured with credentials: 'include')
  -> components/      (shared layout shell + reusable UI primitives)
```

---

## Complete Directory Tree

```text
shayona-hrms/
├── package.json
├── package-lock.json
├── README.md
├── PROJECT_STRUCTURE.md
├── backend/
│   ├── .env
│   ├── .env.example
│   ├── jest.config.js
│   ├── package.json
│   ├── package-lock.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   ├── employeeMasterData.json
│   │   │   ├── env.js
│   │   │   └── theme.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── contractorController.js
│   │   │   ├── employeeController.js
│   │   │   └── rosterController.js
│   │   ├── middlewares/
│   │   │   ├── authMiddleware.js
│   │   │   ├── errorHandler.js
│   │   │   └── validateMiddleware.js
│   │   ├── models/
│   │   │   ├── BaseModel.js
│   │   │   ├── ContractorModel.js
│   │   │   ├── EmployeeModel.js
│   │   │   ├── ShiftRosterModel.js
│   │   │   └── UserModel.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── contractorRoutes.js
│   │   │   ├── employeeRoutes.js
│   │   │   └── rosterRoutes.js
│   │   ├── services/
│   │   │   ├── authService.js
│   │   │   ├── contractorService.js
│   │   │   ├── employeeContractorService.js
│   │   │   ├── employeeService.js
│   │   │   └── rosterService.js
│   │   └── utils/
│   │       ├── AppError.js
│   │       ├── asyncHandler.js
│   │       ├── authToken.js
│   │       ├── pagination.js
│   │       ├── response.js
│   │       └── validators/
│   │           ├── contractorValidator.js
│   │           ├── employeeValidator.js
│   │           └── rosterValidator.js
│   └── tests/
│       ├── auth.test.js
│       ├── contractors.test.js
│       ├── employees.test.js
│       ├── rosters.test.js
│       └── testHelper.js
└── frontend/
    ├── .env.example
    ├── .gitignore
    ├── components.json
    ├── eslint.config.js
    ├── index.html
    ├── jsconfig.json
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    ├── public/
    │   └── shayona-logo.png
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── app/
        │   └── store.js
        ├── assets/
        │   └── shayona-logo.png
        ├── components/
        │   ├── layout/
        │   │   ├── AppLayout.jsx
        │   │   ├── Footer.jsx
        │   │   ├── Header.jsx
        │   │   └── Sidebar.jsx
        │   └── ui/
        │       ├── alert-banner.jsx
        │       ├── badge.jsx
        │       ├── button.jsx
        │       ├── input.jsx
        │       ├── modal.jsx
        │       ├── separator.jsx
        │       ├── sheet.jsx
        │       └── table.jsx
        ├── data/
        │   └── employeeMasterData.json
        ├── features/
        │   ├── auth/
        │   │   ├── authApi.js
        │   │   ├── authSlice.js
        │   │   ├── GlassArtPanel.jsx
        │   │   └── LoginPage.jsx
        │   ├── contractors/
        │   │   ├── AssignEmployeesModal.jsx
        │   │   ├── contractorApi.js
        │   │   ├── ContractorEmployeesView.jsx
        │   │   ├── ContractorFormModal.jsx
        │   │   ├── ContractorsPage.jsx
        │   │   ├── ContractorTable.jsx
        │   │   └── contractorValidation.js
        │   ├── employees/
        │   │   ├── DepartmentJobTab.jsx
        │   │   ├── EmployeeAddressSection.jsx
        │   │   ├── employeeApi.js
        │   │   ├── EmployeeBulkDeleteModal.jsx
        │   │   ├── employeeCsv.js
        │   │   ├── EmployeeDirectoryTable.jsx
        │   │   ├── EmployeeFormField.jsx
        │   │   ├── employeeFormStyles.js
        │   │   ├── EmployeeFormView.jsx
        │   │   ├── employeeOptions.js
        │   │   ├── EmployeesPage.jsx
        │   │   ├── EmployeeSummaryCard.jsx
        │   │   ├── employeeValidation.js
        │   │   ├── PersonalDetailsTab.jsx
        │   │   └── ShiftWeeklyOffTab.jsx
        │   └── rosters/
        │       ├── MonthlyShiftMatrix.jsx
        │       ├── QuickShiftModal.jsx
        │       ├── rosterApi.js
        │       ├── SelectedDayRosterPanel.jsx
        │       ├── ShiftCalendarGrid.jsx
        │       ├── shiftCalendarUtils.js
        │       └── ShiftDashboardPage.jsx
        ├── routes/
        │   ├── AppRoutes.jsx
        │   ├── ProtectedRoute.jsx
        │   └── routeConfig.js
        ├── services/
        │   └── baseApi.js
        ├── styles/
        │   └── theme.css
        └── utils/
            └── cn.js
```

---

## Root Files

| Path | Purpose |
| :--- | :--- |
| `package.json` | Root workspace helper scripts (`dev:backend`, `start:backend`, `dev:frontend`, `build:frontend`, `lint:frontend`) |
| `package-lock.json` | Root npm lockfile |
| `README.md` | Project overview, setup guide, API list, and module creation walkthrough |
| `PROJECT_STRUCTURE.md` | Up-to-date directory tree and file-by-file map of the project |

---

## Backend (`backend/`)

### Root Configuration & Entry Points
| Path | Purpose |
| :--- | :--- |
| `backend/.env` | Local runtime environment variables (MySQL connection, JWT secret, ports — never commit or expose) |
| `backend/.env.example` | Safe template listing required backend environment variables |
| `backend/jest.config.js` | Jest configuration for API integration tests |
| `backend/package.json` | Backend dependencies (`express`, `mysql2`, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `cors`, `dotenv`) and test/dev scripts |
| `backend/package-lock.json` | Backend dependency lockfile |
| `backend/src/app.js` | Express 5 app setup (CORS, cookie parser, JSON body parser), `/api/health`, `/api/theme`, feature route mounting, and error middleware |
| `backend/src/server.js` | Database initialization, default `users` seeding, and HTTP server startup |

### `backend/src/config/`
| Path | Purpose |
| :--- | :--- |
| `db.js` | `mysql2/promise` pool, schema creation (`users`, `employees`, `contractors`, `shift_rosters`), `withTransaction()`, and `closePool()` |
| `env.js` | Environment loader & validation (automatically targets the test database when `NODE_ENV=test`) |
| `theme.js` | Theme metadata payload returned by `/api/theme` |
| `employeeMasterData.json` | Master dropdown values (companies, departments, designations, categories, shifts, states/cities) |

### `backend/src/models/`
| Path | Purpose |
| :--- | :--- |
| `BaseModel.js` | Shared parameterized MySQL CRUD class (`findAll`, `findById`, `findOne`, `findByIds`, `findByField`, `exists`, `count`, `create`, `update`, `remove`, `removeMany`, `updateWhere`) |
| `UserModel.js` | `BaseModel` configuration for the `users` table |
| `ContractorModel.js` | `BaseModel` configuration for the `contractors` table |
| `EmployeeModel.js` | `BaseModel` configuration for the `employees` table (column whitelist, boolean/JSON/default-empty field mappings) |
| `ShiftRosterModel.js` | `BaseModel` configuration for the `shift_rosters` table |

### `backend/src/services/`
| Path | Purpose |
| :--- | :--- |
| `authService.js` | Login credential verification, user profile resolution, and default `users` table seeding |
| `contractorService.js` | Contractor CRUD, employee count aggregation, deletion protection checks, and contractor assignment rules |
| `employeeContractorService.js` | Transaction-safe linking and unlinking of employees to contractors |
| `employeeService.js` | Employee listing/filtering, record formatting, bulk deletion, and master option helpers |
| `rosterService.js` | Shift roster querying, calendar/matrix summaries, and shift assignment upserts/deletes |

### `backend/src/controllers/`
| Path | Purpose |
| :--- | :--- |
| `authController.js` | HTTP handlers for `/api/auth` (`login`, `logout`, `me`) using `asyncHandler` |
| `contractorController.js` | HTTP handlers for contractor CRUD and contractor-employee assignment endpoints |
| `employeeController.js` | HTTP handlers for employee CRUD, bulk delete, and metadata endpoints |
| `rosterController.js` | HTTP handlers for shift roster endpoints |

### `backend/src/routes/`
| Path | Purpose |
| :--- | :--- |
| `authRoutes.js` | URL-to-controller mappings for `/api/auth` |
| `contractorRoutes.js` | URL-to-controller mappings for `/api/contractors` |
| `employeeRoutes.js` | URL-to-controller mappings for `/api/employees` |
| `rosterRoutes.js` | URL-to-controller mappings for `/api/rosters` |

### `backend/src/middlewares/`
| Path | Purpose |
| :--- | :--- |
| `authMiddleware.js` | JWT cookie verification (`requireAuth`) and role checks (`requireRole`) |
| `validateMiddleware.js` | Middleware bridging request validators to Express routes |
| `errorHandler.js` | 404 fallback and central Express error handler mapping `AppError` and MySQL errors |

### `backend/src/utils/`
| Path | Purpose |
| :--- | :--- |
| `AppError.js` | Operational error class carrying an HTTP status code |
| `asyncHandler.js` | Wrapper for async Express route handlers |
| `authToken.js` | JWT signing/verification and `httpOnly` cookie helpers |
| `pagination.js` | Query parameter parser for pagination (`page`, `limit`, `offset`) |
| `response.js` | Consistent JSON response helper |
| `validators/contractorValidator.js` | Request validation and normalization for contractor payloads |
| `validators/employeeValidator.js` | Request validation and normalization for employee payloads |
| `validators/rosterValidator.js` | Request validation and normalization for shift roster payloads |

### `backend/tests/`
| Path | Purpose |
| :--- | :--- |
| `testHelper.js` | Shared Supertest setup, test database helpers, and authenticated cookie helpers |
| `auth.test.js` | Auth API integration tests (`login`, `logout`, `me`, invalid tokens) |
| `contractors.test.js` | Contractor API integration tests (CRUD, duplicate code, assignment, delete protection) |
| `employees.test.js` | Employee API integration tests (CRUD, validation, bulk delete, contractor linkage) |
| `rosters.test.js` | Shift Roster API integration tests (list, upsert, delete, edge cases) |

---

## Frontend (`frontend/`)

### Root & Public Assets
| Path | Purpose |
| :--- | :--- |
| `frontend/.env.example` | Sample frontend environment variables (`VITE_API_URL`) |
| `frontend/.gitignore` | Git ignore rules for build outputs and local env files |
| `frontend/components.json` | Component configuration metadata |
| `frontend/eslint.config.js` | ESLint rules for React 19 + JS |
| `frontend/index.html` | Root HTML page loaded by Vite |
| `frontend/jsconfig.json` | Editor JS path configuration (`@/*` alias) |
| `frontend/package.json` | Frontend dependencies (`react`, `@reduxjs/toolkit`, `react-redux`, `lucide-react`, Radix UI, Tailwind CSS 4) |
| `frontend/package-lock.json` | Frontend dependency lockfile |
| `frontend/vite.config.js` | Vite configuration (React Compiler, Tailwind CSS 4 plugin, `/api` backend proxy) |
| `frontend/public/shayona-logo.png` | Static company logo asset |

### Core Application Setup (`frontend/src/`)
| Path | Purpose |
| :--- | :--- |
| `main.jsx` | Mounts React app inside Redux `<Provider>` |
| `App.jsx` | Root component rendering `<AppRoutes />` |
| `index.css` | Main stylesheet importing Tailwind and theme styles |
| `app/store.js` | Configures Redux Toolkit store (`baseApi` reducer/middleware + `authSlice`) |
| `services/baseApi.js` | Shared RTK Query API base (`VITE_API_URL`, `credentials: 'include'`, cache tag types) |
| `routes/routeConfig.js` | Page keys, titles, and sidebar navigation definitions |
| `routes/ProtectedRoute.jsx` | Session verification guard redirecting unauthenticated users to login |
| `routes/AppRoutes.jsx` | Renders active workspace module and synchronizes URL route state across refreshes |
| `data/employeeMasterData.json` | Frontend dropdown data (states, cities, companies, departments, designations, shifts) |
| `assets/shayona-logo.png` | Bundled logo image |
| `styles/theme.css` | Custom CSS design tokens and theme variables |
| `utils/cn.js` | Tailwind classname merge utility |

### Shared Components (`frontend/src/components/`)
| Path | Purpose |
| :--- | :--- |
| `layout/AppLayout.jsx` | Authenticated workspace layout combining sidebar, header, content area, and footer |
| `layout/Sidebar.jsx` | Collapsible navigation sidebar with active route indicator and sign-out action |
| `layout/Header.jsx` | Top navigation bar with page title, quick search, user profile badge, and logout button |
| `layout/Footer.jsx` | Bottom status bar showing branding and API connection badge |
| `ui/alert-banner.jsx` | Reusable status/error notification banner |
| `ui/badge.jsx` | Reusable badge/pill component |
| `ui/button.jsx` | Reusable styled button variants |
| `ui/input.jsx` | Reusable form input component |
| `ui/modal.jsx` | Reusable modal wrapper built on Radix Dialog |
| `ui/separator.jsx` | Reusable divider line |
| `ui/sheet.jsx` | Slide-over sheet/drawer component |
| `ui/table.jsx` | Reusable styled table building blocks |

### Feature Modules (`frontend/src/features/`)

#### `auth/`
| Path | Purpose |
| :--- | :--- |
| `authApi.js` | RTK Query endpoints for login, logout, and `/api/auth/me` |
| `authSlice.js` | Redux slice managing client auth user/session state |
| `GlassArtPanel.jsx` | Shayona glass-inspired background vector visual on the login screen |
| `LoginPage.jsx` | Liquid-glass sign-in screen with quick-fill support and cookie session login |

#### `contractors/`
| Path | Purpose |
| :--- | :--- |
| `contractorApi.js` | RTK Query endpoints for contractor CRUD and contractor-employee assignment |
| `contractorValidation.js` | Client-side validation rules for contractor form inputs |
| `ContractorsPage.jsx` | Contractor Master workspace page coordinating list, modals, and assigned-employees view |
| `ContractorTable.jsx` | Searchable contractor listing table with employee counts and actions |
| `ContractorFormModal.jsx` | Modal dialog for creating and editing contractors |
| `ContractorEmployeesView.jsx` | Sub-view listing employees currently linked to a contractor |
| `AssignEmployeesModal.jsx` | Modal to assign or unassign employees under a contractor |

#### `employees/`
| Path | Purpose |
| :--- | :--- |
| `employeeApi.js` | RTK Query endpoints for employee CRUD, bulk delete, and master options |
| `employeeValidation.js` | Client-side validation rules across employee form fields |
| `employeeOptions.js` | Helper options and mappings built from `employeeMasterData.json` |
| `employeeFormStyles.js` | Shared input/label/section CSS classes for employee forms |
| `employeeCsv.js` | CSV template download and bulk employee export helpers |
| `EmployeesPage.jsx` | Employee Master page toggling between directory table and multi-tab form |
| `EmployeeDirectoryTable.jsx` | Searchable, paginated employee directory with multi-select and CSV actions |
| `EmployeeFormView.jsx` | Multi-tab create/edit employee form container with summary card |
| `PersonalDetailsTab.jsx` | Personal details tab (code, name, DOB, gender, email, Aadhaar, PAN, etc.) |
| `DepartmentJobTab.jsx` | Department/job details tab (company, department, designation, category, contractor dropdown) |
| `ShiftWeeklyOffTab.jsx` | Shift assignment, weekly off, and Saturday off/half-day rules tab |
| `EmployeeAddressSection.jsx` | Permanent/local address fields with state/city cascading dropdowns |
| `EmployeeFormField.jsx` | Shared field wrapper with label, required marker, and validation message |
| `EmployeeSummaryCard.jsx` | Live summary preview card beside the employee form |
| `EmployeeBulkDeleteModal.jsx` | Confirmation modal for deleting multiple selected employees |

#### `rosters/`
| Path | Purpose |
| :--- | :--- |
| `rosterApi.js` | RTK Query endpoints for fetching, creating/updating, and deleting shift rosters |
| `shiftCalendarUtils.js` | Date calculation, month grid builder, and shift styling helpers |
| `ShiftDashboardPage.jsx` | Overview page switching between Shift Calendar and Monthly Shift Matrix |
| `ShiftCalendarGrid.jsx` | Monthly calendar showing each employee's shift per day with department/employee filters |
| `MonthlyShiftMatrix.jsx` | Tabular monthly matrix showing day-by-day shifts across employees |
| `SelectedDayRosterPanel.jsx` | Detail panel displaying and editing shifts for the selected day |
| `QuickShiftModal.jsx` | Modal for assigning or updating an employee's shift on a chosen date |
