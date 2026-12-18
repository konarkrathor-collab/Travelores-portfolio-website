# Travelores

A travel itinerary website. Visitors browse curated multi-day trip plans; registered users can log in and save their own itineraries.

https://github.com/user-attachments/assets/88403d07-e9e4-439b-a688-e82ab49d59ca

## Tech stack

| Layer    | Tech                                   |
| -------- | -------------------------------------- |
| Frontend | HTML, CSS, vanilla JavaScript          |
| Backend  | Node.js, Express                       |
| Database | MySQL (via `mysql2`, prepared statements) |
| Auth     | bcrypt password hashing, JWT bearer tokens |

## Features

- **Itinerary pages** – day-by-day plans for each destination.
- **Sign up / log in** – passwords are hashed with bcrypt; login returns a JWT that expires after a day.
- **Saved itineraries** – logged-in users can create and list their own trips (`/api/itineraries`, JWT-protected).
- **Input validation** – required fields, minimum password length, end date not before start date, duplicate-email handling.

## Project structure

```
server.js        Express app: API routes + serves public/
database.sql     MySQL schema (users, wishlist, itineraries)
public/          Frontend pages (WEBSITE.HTML is the home page) and images
.env.example     Config template
```

## API

| Method | Route               | Auth | Body |
| ------ | ------------------- | ---- | ---- |
| POST   | `/api/register`     | –    | `name, email, phone, password` |
| POST   | `/api/login`        | –    | `email, password` → `{ token, user }` |
| GET    | `/api/itineraries`  | JWT  | – |
| POST   | `/api/itineraries`  | JWT  | `destination_name, start_date, end_date` |

Send the token as `Authorization: Bearer <token>`.

## Run locally

Needs Node.js 18+ and MySQL 8.

```bash
git clone https://github.com/konarkrathor-collab/Travelores-portfolio-website.git
cd Travelores-portfolio-website
npm install

mysql -u root -p < database.sql   # creates travelores_db and its tables

cp .env.example .env              # then fill in JWT_SECRET and DB_PASSWORD
npm start                         # http://localhost:3000
```

## What I'd do next

- Move the itinerary content from hard-coded HTML into the database and render it from the API.
- Add tests for the auth and itinerary routes (Jest + Supertest).
- Deploy it (Render or Railway for the API, a managed MySQL instance) and link the live site here.
