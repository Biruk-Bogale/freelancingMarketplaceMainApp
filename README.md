<div align="center">

# 🤝 Zialem Marketplace

**Multi-Role Freelance & Agency Marketplace · Monorepo**

Zialem Marketplace is a multi-role freelance marketplace for connecting clients with individual freelancers and agencies. It includes public talent and agency discovery, job posting and proposal workflows, contract and delivery management, direct messaging, notifications, settings, and administration tools.

<p>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL/Neon" />
  <img src="https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis" />
  <img src="https://img.shields.io/badge/NATS-JetStream-27AAE1?style=for-the-badge&logo=natsdotio&logoColor=white" alt="NATS JetStream" />
</p>

<p>
  <a href="#-monorepo-structure">Monorepo</a> •
  <a href="#-technology-stack">Tech Stack</a> •
  <a href="#-prerequisites">Prerequisites</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-run-locally">Run Locally</a> •
  <a href="#-available-api-areas">API Areas</a> •
  <a href="#-useful-commands">Commands</a>
</p>

</div>

## 📂 Monorepo Structure

The repository is organized as a small monorepo:

| Directory | Description |
| :--- | :--- |
| `apps/landing-page` | Public website, authentication entry points, talent directory, agency directory, and work listings |
| `apps/client-dashboard` | Client workspace for posting jobs, reviewing proposals, hiring talent, and managing contracts |
| `apps/freelancer-dashboard` | Freelancer workspace for finding jobs, submitting proposals, tracking contracts, and updating profiles |
| `apps/agency-dashboard` | Agency workspace for teams, contracts, proposals, jobs, messages, and finances |
| `apps/admin-dashboard` | Administrative dashboard |
| `services` | Express API, PostgreSQL data layer, Redis, NATS events, Clerk authentication, ImageKit uploads, and Stripe payments |

## 🧱 Technology Stack

<div align="center">

<img src="https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
<img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Express_5-000000?style=flat-square&logo=express&logoColor=white" alt="Express 5" />
<img src="https://img.shields.io/badge/Drizzle_ORM-C5F74F?style=flat-square&logo=drizzle&logoColor=black" alt="Drizzle ORM" />
<img src="https://img.shields.io/badge/PostgreSQL%2FNeon-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL/Neon" />
<img src="https://img.shields.io/badge/Redis-DC382D?style=flat-square&logo=redis&logoColor=white" alt="Redis" />
<img src="https://img.shields.io/badge/NATS_JetStream-27AAE1?style=flat-square&logo=natsdotio&logoColor=white" alt="NATS JetStream" />
<img src="https://img.shields.io/badge/Clerk-6C47FF?style=flat-square&logo=clerk&logoColor=white" alt="Clerk" />
<img src="https://img.shields.io/badge/ImageKit-1E88E5?style=flat-square" alt="ImageKit" />
<img src="https://img.shields.io/badge/Stripe-635BFF?style=flat-square&logo=stripe&logoColor=white" alt="Stripe" />
<img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />

</div>

## 📋 Prerequisites

- Node.js 20.9 or newer
- npm
- Docker Desktop or Docker Engine
- A PostgreSQL database, such as Neon
- Clerk application credentials
- Optional: ImageKit, Stripe, and Stripe CLI credentials

## 🚀 Quick Start

### 1. Start Redis and NATS

```powershell
cd services
docker compose up -d
```

Redis will listen on `127.0.0.1:6380` and NATS on `127.0.0.1:4222`.

### 2. Configure the API

Create `services/.env` and provide the required values:

<details>
<summary><strong>View <code>services/.env</code> template</strong></summary>

```dotenv
PORT=4000
NODE_ENV=development
DATABASE_URL=postgresql://<user>:<password>@<host>/<database>?sslmode=require

REDIS_HOST=localhost
REDIS_PORT=6380
REDIS_PASSWORD=zialemmarketplace
REDIS_DB=0
NATS_URL=nats://localhost:4222

CLERK_SECRET_KEY=<clerk-secret-key>
IMAGEKIT_PRIVATE_KEY=<imagekit-private-key>
ONE_MINUTE_LOGS_API_KEY=<optional-logging-api-key>

STRIPE_SECRET_KEY=<stripe-secret-key>
STRIPE_WEBHOOK_SECRET=<stripe-webhook-secret>
FREELANCER_DASHBOARD=http://localhost:3002
```

</details>

Apply the database migrations:

```powershell
npm install
npm run db:push
```

### 3. Configure the frontend apps

Create a local `.env` file in each Next.js app that you plan to run. A typical landing-page and dashboard configuration is:

<details>
<summary><strong>View frontend <code>.env</code> template</strong></summary>

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=<clerk-publishable-key>
CLERK_SECRET_KEY=<clerk-secret-key>

NEXT_PUBLIC_LANDING_PAGE=http://localhost:3000
NEXT_PUBLIC_CLIENT_DASHBOARD=http://localhost:3001
NEXT_PUBLIC_FREELANCER_DASHBOARD=http://localhost:3002
NEXT_PUBLIC_SERVER_URI=http://localhost:4000/api/v1
```

</details>

For agency and admin apps, also use `NEXT_PUBLIC_SERVER_URI` and the Clerk variables where authentication is enabled.

> [!WARNING]
> Do not commit real credentials. Rotate any API keys that may previously have been committed to the repository.

### 4. Install dependencies

Run this in every app or service you will use:

```powershell
cd apps\landing-page
npm install

cd ..\client-dashboard
npm install

cd ..\freelancer-dashboard
npm install

cd ..\agency-dashboard
npm install

cd ..\admin-dashboard
npm install

cd ..\..\services
npm install
```

## ⚡ Run Locally

Open separate PowerShell terminals.

| Service | Directory | Command | URL |
| :--- | :--- | :--- | :--- |
| **API** | `services` | `npm run dev` | `http://localhost:4000` |
| **Landing page** | `apps\landing-page` | `npm run dev -- -p 3000` | `http://localhost:3000` |
| **Client dashboard** | `apps\client-dashboard` | `npm run dev -- -p 3001` | `http://localhost:3001` |
| **Freelancer dashboard** | `apps\freelancer-dashboard` | `npm run dev` | `http://localhost:3002` |
| **Agency dashboard** | `apps\agency-dashboard` | `npm run dev -- -p 3003` | `http://localhost:3003` |
| **Admin dashboard** | `apps\admin-dashboard` | `npm run dev -- -p 3004` | `http://localhost:3004` |

> [!TIP]
> Verify the API with:
> - `http://localhost:4000/`
> - `http://localhost:4000/api/v1/health`

## 💳 Optional Stripe Webhooks

Install the Stripe CLI, authenticate it, and forward webhook events to the API:

```powershell
winget install --id Stripe.StripeCLI
stripe login
stripe listen --all-snapshot --forward-to localhost:4000/api/v1/connects/webhook
```

Set the generated webhook signing secret as `STRIPE_WEBHOOK_SECRET` in `services/.env`.

## 📡 Available API Areas

| Endpoint | Endpoint |
| :--- | :--- |
| `/api/v1/auth` | `/api/v1/proposals` |
| `/api/v1/client` | `/api/v1/connects` |
| `/api/v1/freelancer` | `/api/v1/notifications` |
| `/api/v1/jobs` | `/api/v1/health` |

## 🛠️ Useful Commands

<table width="100%">
  <tr>
    <th align="left" width="50%">From <code>services</code></th>
    <th align="left" width="50%">From any Next.js app</th>
  </tr>
  <tr>
    <td valign="top"><pre><code>npm run dev
npm run typecheck
npm run db:generate
npm run db:migrate
npm run db:push</code></pre></td>
    <td valign="top"><pre><code>npm run dev
npm run build
npm run lint
npm run start</code></pre></td>
  </tr>
</table>
