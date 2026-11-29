# RUET Health Complex — Frontend

A web-based healthcare management system for the **Rajshahi University of Engineering & Technology (RUET) Health Complex**. It digitises the on-campus medical centre: appointment booking, consultations, e-prescriptions, medical certificates, laboratory tests and reports, test billing, medicine dispensing, and full administration, for students, teachers, officers and medical staff.

**Live demo:** https://ruethealthcenter.netlify.app/
**Backend API:** [tanjim079/medicalsystembackend](https://github.com/tanjim079/medicalsystembackend)

---

## Table of Contents

- [Features](#features)
- [User Roles](#user-roles)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Routes](#routes)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Deployment](#deployment)
- [Continuous Integration](#continuous-integration)
- [Roadmap](#roadmap)

---

## Features

### Public website
- Home page with service hours, emergency ambulance contacts and quick links
- Services, doctors, staff directory, laboratory test catalogue (with prices) and MoU partner hospitals
- Secure login for all roles

### Patients (Student / Teacher / Officer)
- Book appointments with a doctor using time slots, and track or cancel them
- Personal medical history (past consultations and prescriptions)
- View and download laboratory reports
- View and download medical certificates
- Profile page

### Doctor
- Dashboard overview with today's appointments and statistics
- Appointment queue management (accept, complete, cancel)
- Consultancy workspace: patient details, treatment history, clinical notes
- Write e-prescriptions (medicines, dosage, advice) and order lab tests
- Issue medical certificates (diagnosis, recommended rest period)
- Printable prescription and certificate views with PDF export

### Receptionist
- Test billing with discounts, tax and payment method, and a printable patient ID label
- Billing history
- Pharmacy and medicine dispensing against prescriptions

### Pathologist
- Dashboard of pending and completed lab requests
- Test management: enter results, validate and publish reports
- Printable report view, and a profile page

### Admin console
- Dashboard with live statistics and recent activity
- User management: create, edit, activate or deactivate, reset password, delete
- Medicines inventory (add, adjust stock, delete)
- Doctors, appointments, lab tests catalogue, billing overview
- Staff directory management, and system settings

### Cross-cutting
- JWT-based authentication with automatic access-token refresh
- Role-based redirects and layout guards
- Client-side PDF generation (`jsPDF` + `html2canvas`)
- Charts with `recharts`
- Fully responsive UI built with Tailwind CSS

---

## User Roles

| Role | Landing route | Main capabilities |
|---|---|---|
| `student`, `officer`, `patient` | `/student` | Appointments, history, lab reports, certificates |
| `teacher` | `/teacher` | Same as above, with a teacher profile |
| `doctor` | `/doctor` | Appointments, consultations, prescriptions, certificates, lab orders |
| `receptionist` | `/receptionist/billing` | Test billing, billing history, medicine dispensing |
| `pathologist` | `/pathologist/dashboard` | Lab requests, results, report validation |
| `pharmacist` | — | Medicine stock (enforced by the backend) |
| `admin` | `/admin` | Full system administration |

The role is read from the authenticated user's Supabase metadata after login. **The backend enforces all permissions**; the frontend only uses the role to choose routes and screens.

---

## Tech Stack

| Category | Technology |
|---|---|
| Framework | React 19 |
| Language | TypeScript 6 |
| Build tool | Vite 8 |
| Routing | React Router 7 (`BrowserRouter`) |
| State management | Zustand 5 (with `persist`) |
| Styling | Tailwind CSS 3, PostCSS, Autoprefixer |
| HTTP | Axios and a `fetch` wrapper with token refresh |
| Charts | Recharts |
| PDF | jsPDF, html2canvas |
| Icons | Lucide React |
| Linting | ESLint 10, typescript-eslint |
| Hosting | Netlify |

---

## System Architecture

```
┌─────────────────────────┐      HTTPS / JSON       ┌──────────────────────────┐      ┌──────────────────────┐
│  React SPA (this repo)  │  ───────────────────▶   │  Express REST API        │ ───▶ │  Supabase            │
│  Netlify                │  Authorization: Bearer  │  (medicalsystembackend)  │      │  PostgreSQL + Auth   │
│  Zustand stores         │  ◀───────────────────   │  Render                  │ ◀─── │                      │
└─────────────────────────┘                         └──────────────────────────┘      └──────────────────────┘
```

- **`src/lib/api.ts`**: an Axios instance that attaches the bearer token and logs the user out on `401`.
- **`src/lib/fetchAuth.ts`**: a `fetch` wrapper that silently calls `POST /auth/refresh` on `401`, retries the request once, and redirects to `/login` if the refresh fails. Concurrent refreshes are de-duplicated.
- **Zustand stores** (`src/store/`) hold domain data (appointments, prescriptions, laboratory, billing, certificates, medicines, tests, users, directory) and talk to the API. Only the auth session is persisted to `localStorage` (`auth-storage`).

---

## Project Structure

```
medicalsystem/
├── public/                 # Static assets, Netlify _redirects, RUET logo
├── src/
│   ├── components/         # Navbar, Footer, ScrollToTop
│   │   └── ui/             # Button, Card, Input, Badge
│   ├── config/
│   │   └── siteSettings.ts # Service hours, ambulance numbers, contact email
│   ├── data/               # Static lab test catalogue, MoU partners
│   ├── features/           # Domain modules
│   │   ├── admin/          # Admin console (users, medicines, doctors, billing, tests, directory, settings)
│   │   ├── doctor/         # Doctor dashboard, consultancy, prescriptions
│   │   ├── pathologist/    # Lab test management and reports
│   │   ├── receptionist/   # Billing, pharmacy, ID labels
│   │   ├── student/        # Student / officer patient portal
│   │   ├── teacher/        # Teacher patient portal
│   │   ├── home/ services/ staff/ tests/ mou/   # Public pages
│   ├── layouts/            # Public, Main, Admin, Doctor, Pathologist layouts
│   ├── lib/                # api.ts, fetchAuth.ts, pdfDownloader.ts
│   ├── pages/              # Login, prescription and certificate pages
│   ├── store/              # Zustand stores
│   ├── types/              # Shared TypeScript types
│   ├── utils/              # Date helpers, appointment time slots
│   ├── App.tsx             # Route table
│   └── main.tsx            # Entry point
├── netlify.toml            # Netlify build and SPA redirect
├── tailwind.config.js
├── vite.config.ts
└── package.json
```

---

## Routes

| Path | Access | Page |
|---|---|---|
| `/` | Public | Home |
| `/services`, `/doctors`, `/staff`, `/tests`, `/mou` | Public | Information pages |
| `/login` | Public | Login |
| `/student`, `/teacher` | Patient | Patient dashboards |
| `/doctor`, `/doctor/appointments`, `/doctor/consultancy`, `/doctor/prescriptions` | Doctor | Doctor console |
| `/prescription/:id`, `/prescription/view/:prescriptionId` | Doctor / Patient | Write / view prescription |
| `/certificate/create/:patientId`, `/certificate/view/:certificateId` | Doctor / Patient | Issue / view certificate |
| `/receptionist/billing`, `/receptionist/billing-history`, `/receptionist/pharmacy` | Receptionist | Front desk |
| `/pathologist/dashboard`, `/pathologist/tests`, `/pathologist/tests/:id`, `/pathologist/profile` | Pathologist | Laboratory |
| `/reports/view/:id` | Authenticated | Lab report view |
| `/admin`, `/admin/{users,medicines,doctors,appointments,tests,billing,directory,settings}` | Admin | Admin console |

---

## Getting Started

### Prerequisites
- Node.js **20.x** or newer
- npm
- A running instance of the [backend API](https://github.com/tanjim079/medicalsystembackend)

### Installation

```bash
git clone https://github.com/tanjim079/medicalsystem.git
```

```bash
cd medicalsystem
```

```bash
npm install
```

Create a `.env` file in the project root (see below), then start the dev server:

```bash
npm run dev
```

The app runs at `http://localhost:5173`.

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_URL` | Yes (production) | `http://localhost:5000/api` | Base URL of the backend REST API, including `/api` |

```env
VITE_API_URL=http://localhost:5000/api
```

> Vite embeds `VITE_*` variables in the bundle when it builds. Never put secrets in them.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build for production into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

---

## Deployment

The app is deployed on **Netlify** at https://ruethealthcenter.netlify.app/.

`netlify.toml` configures:
- Build command: `npm run build`
- Publish directory: `dist`
- An SPA fallback (`/* → /index.html 200`) so deep links work with `BrowserRouter`

To deploy your own copy:
1. Import the repository in Netlify.
2. Set `VITE_API_URL` to your backend URL (for example `https://<your-service>.onrender.com/api`) under **Site settings → Environment variables**.
3. Trigger a deploy.

---

## Continuous Integration

GitHub Actions (`.github/workflows/main.yml`) runs on every push and pull request to `main`:
1. Set up Node.js 20
2. `npm install`
3. `npm run build`

---

## Roadmap

- Route-level code splitting (`React.lazy`) to reduce the main bundle, which is currently over 500 kB
- Centralised route guard component for all protected routes
- Unit and component tests (Vitest + React Testing Library)
- Real-time appointment and lab-status updates
- Patient-facing notifications (email / SMS)

---

## Related Repository

- **Backend:** https://github.com/tanjim079/medicalsystembackend

## Acknowledgements

Built for the **RUET Health Complex**, Rajshahi University of Engineering & Technology, Bangladesh.
