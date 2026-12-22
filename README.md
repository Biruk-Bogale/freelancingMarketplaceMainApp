# Zialem Marketplace

Zialem Marketplace is a multi-role freelance marketplace for connecting clients with individual freelancers and agencies. It includes public talent and agency discovery, job posting and proposal workflows, contract and delivery management, direct messaging, notifications, settings, and administration tools.

The repository is organized as a small monorepo:

- `apps/landing-page` - public website, authentication entry points, talent directory, agency directory, and work listings
- `apps/client-dashboard` - client workspace for posting jobs, reviewing proposals, hiring talent, and managing contracts
- `apps/freelancer-dashboard` - freelancer workspace for finding jobs, submitting proposals, tracking contracts, and updating profiles
- `apps/agency-dashboard` - agency workspace for teams, contracts, proposals, jobs, messages, and finances
- `apps/admin-dashboard` - administrative dashboard
- `services` - Express API, PostgreSQL data layer, Redis, NATS events, Clerk authentication, ImageKit uploads, and Stripe payments

## Technology Stack

- Next.js 16, React 19, and TypeScript
- Express 5 and Drizzle ORM
- PostgreSQL/Neon
- Redis
- NATS JetStream
- Clerk
- ImageKit
- Stripe
- Tailwind CSS

## Prerequisites

- Node.js 20.9 or newer
- npm
- Docker Desktop or Docker Engine
- A PostgreSQL database, such as Neon
- Clerk application credentials
- Optional: ImageKit, Stripe, and Stripe CLI credentials

## Quick Start

### 1. Start Redis and NATS

```powershell
cd services
docker compose up -d
```

Redis will listen on `127.0.0.1:6380` and NATS on `127.0.0.1:4222`.

### 2. Configure the API

Create `services/.env` and provide the required values:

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

Apply the database migrations:

```powershell
npm install
npm run db:push
```

### 3. Configure the frontend apps

Create a local `.env` file in each Next.js app that you plan to run. A typical landing-page and dashboard configuration is:

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=<clerk-publishable-key>
CLERK_SECRET_KEY=<clerk-secret-key>

NEXT_PUBLIC_LANDING_PAGE=http://localhost:3000
NEXT_PUBLIC_CLIENT_DASHBOARD=http://localhost:3001
NEXT_PUBLIC_FREELANCER_DASHBOARD=http://localhost:3002
NEXT_PUBLIC_SERVER_URI=http://localhost:4000/api/v1
```

For agency and admin apps, also use `NEXT_PUBLIC_SERVER_URI` and the Clerk variables where authentication is enabled.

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

## Run Locally

Open separate PowerShell terminals.

### API

```powershell
cd services
npm run dev
```

The API runs at `http://localhost:4000`. Verify it with:

- `http://localhost:4000/`
- `http://localhost:4000/api/v1/health`

### Landing page

```powershell
cd apps\landing-page
npm run dev -- -p 3000
```

Open `http://localhost:3000`.

### Client dashboard

```powershell
cd apps\client-dashboard
npm run dev -- -p 3001
```

Open `http://localhost:3001`.

### Freelancer dashboard

```powershell
cd apps\freelancer-dashboard
npm run dev
```

Open `http://localhost:3002`.

### Agency dashboard

```powershell
cd apps\agency-dashboard
npm run dev -- -p 3003
```

Open `http://localhost:3003`.

### Admin dashboard

```powershell
cd apps\admin-dashboard
npm run dev -- -p 3004
```

Open `http://localhost:3004`.

## Optional Stripe Webhooks

Install the Stripe CLI, authenticate it, and forward webhook events to the API:

```powershell
winget install --id Stripe.StripeCLI
stripe login
stripe listen --all-snapshot --forward-to localhost:4000/api/v1/connects/webhook
```

Set the generated webhook signing secret as `STRIPE_WEBHOOK_SECRET` in `services/.env`.

## Available API Areas

- `/api/v1/auth`
- `/api/v1/client`
- `/api/v1/freelancer`
- `/api/v1/jobs`
- `/api/v1/proposals`
- `/api/v1/connects`
- `/api/v1/notifications`
- `/api/v1/health`

## Useful Commands

From `services`:

```powershell
npm run dev
npm run typecheck
npm run db:generate
npm run db:migrate
npm run db:push
```

From any Next.js app:

```powershell
npm run dev
npm run build
npm run lint
npm run start
```
