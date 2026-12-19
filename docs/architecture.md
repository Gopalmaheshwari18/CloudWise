
# CloudWise – System Architecture

## 1. Project Overview

CloudWise is a cloud advisory platform that helps startups and businesses choose suitable cloud service models, deployment models, and cost-effective infrastructure.

It also provides monthly cost comparisons and a 24-hour cloud elasticity simulation.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Charts | Recharts |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git and GitHub |

## 3. System Architecture

```mermaid
flowchart TB
    U[User / Evaluator]

    subgraph FE["Frontend - Vercel"]
        UI["React + Vite"]
        A["Workload Assessment"]
        R["Cloud Recommendations"]
        C["Cost Comparison"]
        E["24-Hour Elasticity Simulator"]
        S["Saved Scenarios"]

        UI --> A
        UI --> R
        UI --> C
        UI --> E
        UI --> S
    end

    subgraph BE["Backend - Render"]
        API["Node.js + Express REST API"]
        RE["Recommendation Engine"]
        CE["Cost Calculation Engine"]
        EE["Elasticity Simulation Engine"]
        SE["Scenario Management"]

        API --> RE
        API --> CE
        API --> EE
        API --> SE
    end

    subgraph DB["Database - MongoDB Atlas"]
        M[("MongoDB")]
        SC["Saved Scenarios Collection"]
        M --> SC
    end

    U --> UI
    UI <-->|"HTTP / JSON"| API
    SE <-->|"Mongoose"| M
```

## 4. Application Workflow

1. User enters application and workload requirements.
2. Backend validates the submitted information.
3. Recommendation engine suggests suitable cloud service and deployment models.
4. Cost engine calculates and compares five cloud infrastructure options.
5. Elasticity engine simulates workload scaling over 24 hours.
6. Users can save and manage their workload scenarios.
7. Saved scenarios are stored in MongoDB Atlas.

## 5. Cloud Cost Models

CloudWise compares the following options using a fictional ABES Cloud rate card:

- On-Demand IaaS
- Reserved IaaS
- Platform as a Service (PaaS)
- Software as a Service (SaaS)
- On-Premise Infrastructure

All costs are illustrative and calculated in Indian Rupees (INR).

## 6. Elasticity Simulation

The platform simulates workload variations across 24 hours.

Key parameters:

- Target CPU utilization: 70%
- Minimum instances: 1
- Scale-up delay: 1 hour
- Monthly billing period: 720 hours

The simulation displays desired instances, available instances, capacity, scaling delays, SLA breaches, and potential cost savings.

## 7. Deployment Architecture

| Component | Hosting Platform |
|---|---|
| Frontend | Vercel |
| Backend API | Render |
| Database | MongoDB Atlas |
| Source Code | GitHub |

## 8. Important Links

- **Live Application:** https://cloud-wise-ashen.vercel.app
- **Backend Health Check:** https://cloudwise-backend-95xn.onrender.com/health
- **GitHub Repository:** https://github.com/Gopalmaheshwari18/CloudWise

## 9. Security and Validation

- Backend request validation
- CORS origin restrictions
- HTTP security headers
- JSON request size limits
- API rate limiting
- Environment variables for sensitive configuration
- MongoDB-based scenario persistence

## 10. Project Objective

CloudWise aims to simplify cloud adoption decisions by combining cloud architecture recommendations, cost estimation, and elasticity simulation into one platform.
