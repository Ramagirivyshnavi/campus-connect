# CampusConnect — College Event Registration Platform

Full-stack multi-college event management and online registration platform built with **React + Vite**, **Java 21 + Spring Boot**, and **MySQL**.

## Features

- **Public Website:** Landing page, participating colleges strip, Explore Events with search/category/status/college filters, and dedicated Event Details pages showing dates, venue, registration deadlines, status, and remaining capacity.
- **Student Portal:** Registration with college-code validation, JWT authentication and logout, persistent session, profile & password management, one-click event registration with duplicate/deadline/capacity protection, and **My Registrations** with cancellation support.
- **Organiser Dashboard:** Create, edit, publish, close, and cancel events for your college; inspect live registration counts and registered student rosters.
- **Multi-College Isolation & Admin Portal:** College-scoped event visibility and registration enforcement on the backend, plus Admin tools to create/update/activate colleges and provision authorised organiser accounts.

## Local Setup

### 1. Database (MySQL)

Ensure MySQL is running on `localhost:3306` with database `college_events` created:

```sql
CREATE DATABASE IF NOT EXISTS college_events;
```

### 2. Backend Configuration

Database credentials and JWT secrets are externalised from [application.properties](backend/src/main/resources/application.properties).

Copy [application-local.properties.example](backend/src/main/resources/application-local.properties.example) to `backend/application-local.properties` (gitignored) or set environment variables:

```powershell
$env:DB_URL="jdbc:mysql://localhost:3306/college_events"
$env:DB_USERNAME="root"
$env:DB_PASSWORD="<your-mysql-password>"
$env:JWT_SECRET="<random-secret-at-least-32-characters>"
```

Optional initial Admin bootstrap (runs only if no `ADMIN` user exists yet):

```powershell
$env:CAMPUSCONNECT_ADMIN_EMAIL="admin@campusconnect.local"
$env:CAMPUSCONNECT_ADMIN_PASSWORD="<strong-admin-password>"
$env:CAMPUSCONNECT_ADMIN_NAME="Platform Admin"
```

Start the backend from `backend/`:

```powershell
.\mvnw.cmd spring-boot:run
```

### 3. Frontend Setup

From `frontend/`:

```powershell
npm.cmd install
npm.cmd run dev
```

Open the Vite dev URL (typically `http://localhost:5173`).

## Verification Commands

- **Backend tests (H2 in-memory MySQL mode):**
  ```powershell
  cd backend
  .\mvnw.cmd test
  ```
- **Frontend lint & production build:**
  ```powershell
  cd frontend
  npm.cmd run lint
  npm.cmd run build
  ```
