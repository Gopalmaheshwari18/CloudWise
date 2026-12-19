# CloudWise
### Cloud Service Model & Cost Optimization Advisor

CloudWise is a cloud advisory and simulation platform that helps startups evaluate cloud service models, deployment models, infrastructure costs, and elasticity requirements before choosing a cloud architecture.

It uses a fictional ABES Cloud rate card to compare infrastructure options and simulate workload scaling over a 24-hour period.

## Live Project

- **Frontend:** https://cloud-wise-ashen.vercel.app
- **Backend:** https://cloudwise-backend-95xn.onrender.com
- **Backend Health:** https://cloudwise-backend-95xn.onrender.com/health
- **GitHub Repository:** https://github.com/Gopalmaheshwari18/CloudWise

## Problem Statement

Choosing an appropriate cloud architecture is difficult for startups because infrastructure decisions involve multiple factors:

- Selecting between IaaS, PaaS, and SaaS.
- Choosing an appropriate deployment model.
- Estimating monthly infrastructure costs.
- Understanding resource utilization and overprovisioning.
- Managing sudden workload spikes while maintaining service availability.

CloudWise addresses these challenges through a unified recommendation, cost comparison, and elasticity simulation platform.

## Key Features

### 1. Workload Assessment
- Collects application requirements and workload details.
- Supports manual hourly traffic input.
- Includes four simulated workload templates.
- Validates workload data on both frontend and backend.

### 2. Cloud Architecture Recommendation
Recommends an appropriate:

**Service Model**
- Infrastructure as a Service (IaaS)
- Platform as a Service (PaaS)
- Software as a Service (SaaS)

**Deployment Model**
- Public Cloud
- Private Cloud
- Hybrid Cloud
- Community Cloud

Recommendations are generated using application type, OS-level control, data residency, and sharing requirements.

### 3. Cloud Cost Comparison

Compares five infrastructure options:

- On-Demand IaaS
- Reserved IaaS
- PaaS
- SaaS
- On-Premise Infrastructure

The comparison includes compute, storage, data transfer, and total monthly costs.

### 4. 24-Hour Elasticity Simulator

An interactive simulator that compares fixed peak provisioning against elastic scaling.

Features:
- Incoming requests per second.
- Desired and available instances.
- One-hour scale-up delay.
- Immediate scale-down at the next hourly boundary.
- SLA breach detection.
- Unserved request estimation.
- Fixed versus elastic cost comparison.
- Savings and overprovisioning analysis.

### 5. Saved Scenarios
- Save workload assessments.
- Persist scenarios in MongoDB Atlas.
- View previously saved scenarios.
- Compare two scenarios.
- Open shareable scenario URLs.
- Delete saved scenarios.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Routing | React Router |
| Charts | Recharts |
| Styling | CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git, GitHub |

## System Architecture

flowchart TB
    U[User / Evaluator]

    subgraph Frontend["Frontend - Vercel"]
        UI[React + Vite]
        P[Assessment & Recommendations]
        C[Cost Comparison]
        E[24-Hour Elasticity Simulator]
        S[Saved Scenarios]
        UI --> P
        UI --> C
        UI --> E
        UI --> S
    end

    subgraph Backend["Backend - Render"]
        API[Node.js + Express REST API]
        R[Recommendation Engine]
        CE[Cost Calculation Engine]
        EE[Elasticity Simulation Engine]
        SC[Scenario Management]
        API --> R
        API --> CE
        API --> EE
        API --> SC
    end

    subgraph Database["Database - MongoDB Atlas"]
        DB[(MongoDB)]
        COL[Saved Scenarios Collection]
        DB --> COL
    end

    U --> UI
    UI <-->|HTTP / JSON| API
    SC <-->|Mongoose| DB


```mermaid
flowchart TD
    U[User / Browser]
    F[React + Vite Frontend]
    API[Express REST API]
    V[Workload Validation]
    R[Recommendation Engine]
    C[Cost Calculation Engine]
    E[Elasticity Simulation Engine]
    S[Scenario Service]
    DB[(MongoDB Atlas)]

    U --> F
    F --> API
    API --> V
    V --> R
    V --> C
    V --> E
    API --> S
    S --> DB
    R --> API
    C --> API
    E --> API

    F -. Hosted on .-> VER[Vercel]
    API -. Hosted on .-> REN[Render]
```

## CloudWise Simulation Configuration

CloudWise uses a fictional ABES Cloud rate card for educational cost estimation. These values are simulated and do not represent actual commercial cloud provider prices.

### IaaS Pricing

| Instance | vCPU | RAM | Capacity | Hourly Price |
|---|---:|---:|---:|---:|
| Small | 2 | 4 GB | 100 RPS | ₹4 |
| Medium | 4 | 8 GB | 200 RPS | ₹8 |
| Large | 8 | 16 GB | 400 RPS | ₹16 |

### Other Pricing

| Service | Price |
|---|---:|
| Reserved IaaS | 40% discount |
| PaaS | ₹6/instance/hour |
| SaaS | ₹150/user/month |
| On-premise server | ₹2,40,000 |
| On-premise amortization | 36 months |
| On-premise upkeep | ₹3,000/server/month |
| Storage | ₹2/GB/month |
| Data transfer out | ₹5/GB |

### System Parameters

- Target utilization: 70%
- Minimum instances: 1
- Scale-up delay: 1 hour
- Monthly billing period: 720 hours

## Core Calculation Logic

### Instance Requirement

Required instances are calculated using:

`ceil(Incoming RPS / (Instance Capacity × 0.70))`

At least one instance is maintained.

### Reserved IaaS Cost

`Peak Instances × Discounted Hourly Rate × 720`

### PaaS Cost

`Monthly Instance Hours × ₹6`

### SaaS Cost

`Number of Users × ₹150`

### On-Premise Cost

`Peak Servers × (₹2,40,000 / 36 + ₹3,000)`

### Elasticity Simulation

The simulator applies a one-hour delay only to scale-up operations.

If desired capacity increases, newly required instances become available in the next hour. Scale-down happens immediately at the next hourly boundary.

SLA breaches are evaluated against the 70% target utilization threshold.

The simulator also estimates physical capacity violations and unserved requests.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Backend and database health |
| GET | `/api/health` | API health |
| POST | `/api/estimate` | Generate recommendations, costs and elasticity results |
| POST | `/api/scenarios` | Save a scenario |
| GET | `/api/scenarios` | List saved scenarios |
| GET | `/api/scenarios/:id` | Retrieve a scenario |
| DELETE | `/api/scenarios/:id` | Delete a scenario |
| GET | `/api/scenarios/compare` | Compare two scenarios |

## Local Installation

### Prerequisites
- Node.js and npm
- MongoDB Atlas account or MongoDB connection string
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Gopalmaheshwari18/CloudWise.git
cd CloudWise
```

### 2. Install backend dependencies

```bash
cd server
npm install
```

### 3. Configure backend environment

Create a `.env` file in the project root using `.env.example` as a reference.

Configure:
- `PORT`
- `NODE_ENV`
- `CLIENT_URL`
- `MONGODB_URI`

Never commit real credentials.

### 4. Start the backend

```bash
npm run dev
```

Backend runs at `http://localhost:5000`.

### 5. Install frontend dependencies

Open another terminal:

```bash
cd client
npm install
```

Create `client/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000
```

### 6. Start the frontend

```bash
npm run dev
```

Frontend runs at `http://localhost:5173`.

## Testing

Backend tests:

```bash
cd server
npm test
```

Frontend tests:

```bash
cd client
npm test
```

Frontend lint:

```bash
npm run lint
```

Frontend production build:

```bash
npm run build
```

## Deployment Architecture

| Component | Hosting |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |

The frontend communicates with the backend using `VITE_API_BASE_URL`.

The backend uses `CLIENT_URL` to configure permitted frontend origins and `MONGODB_URI` for database connectivity.

All deployment credentials are stored as environment variables and are excluded from the public repository.

## Scalability Considerations

CloudWise demonstrates basic cloud scalability concepts through simulated traffic profiles, capacity planning, target utilization, and delayed scaling.

The simulator helps identify potential capacity shortages and overprovisioning under different workload patterns.

The application has not been independently load-tested for 800 concurrent users. Any production-scale capacity claim would require additional load testing and infrastructure validation.

## AI Usage Declaration

AI-assisted development tools, including ChatGPT and Antigravity, were used for development assistance, debugging, code review, and documentation support.

The project implementation, integration, testing, and final verification were carried out as part of the project work. This declaration should be adjusted to accurately reflect the actual contribution of each tool and the author.

## Own Work Declaration

I declare that this project was developed as my hackathon submission. I have reviewed and tested its functionality and can explain its architecture, implementation, and underlying calculations.

## Disclaimer

CloudWise is an educational cloud advisory and simulation project. Its ABES Cloud pricing model, infrastructure capacities, and workload templates are fictional and intended for demonstration purposes only.

---

**Developed for Cloud Computing Hackathon 2026.**