# Frontend

React, TypeScript and Vite frontend for the DACN learning support system. The current screens use Cohere-inspired design tokens from `DESIGN-cohere.md` and connect to the existing ASP.NET API.

## Run locally

Start the backend on `http://localhost:8080`, then run:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Vite proxies `/api` to `http://localhost:8080`, so local development does not require a separate CORS setup. To use another API origin, set `VITE_API_BASE` (for example `https://host.example/api`).

## Run with Docker Compose

From the repository root, use `docker compose up -d --build`. The frontend is served at `http://localhost:5173`; Nginx forwards `/api` requests to the backend container. Swagger remains available at `http://localhost:8080/swagger`.

## Main areas

- Shared: sign in, session expiry handling and password changes.
- Admin: system health, account management, Excel student import, departments, courses, semesters, rooms, scheduled sections, ML models, retraining and semester/year statistics.
- Lecturer: assigned classes, class roster, attendance, grade entry, risk prediction and history, class risk dashboard and warnings.
- Student: weekly timetable with room/building/floor, dated weekly schedule, exam dates/rooms/results, transcript with semester/year/cumulative GPA, risk explanations/suggestions and notifications.

Null final scores and GPA values are shown as “Chưa có dữ liệu” for semesters still in progress. Historical semesters display available results.

The frontend uses the backend as the source of truth for score calculations, risk levels and authorization. Build with `npm run build`.
