# CloudWise – Evaluator Testing Guide

## 1. Project Overview
CloudWise is a cloud advisory platform that helps startups evaluate cloud service models, deployment models, infrastructure costs, and workload elasticity.

## 2. Live Application
- Frontend: https://cloud-wise-ashen.vercel.app
- Backend Health Check: https://cloudwise-backend-95xn.onrender.com/health
- GitHub Repository: https://github.com/Gopalmaheshwari18/CloudWise

## 3. How to Test

### Step 1: Open the Application
Visit the frontend URL and verify that the application loads successfully and the backend connection status is visible.

### Step 2: Workload Assessment
- Open the workload assessment page.
- Enter application details.
- Select a predefined workload template or enter hourly traffic manually.
- Submit the assessment.

### Step 3: Cloud Recommendations
Review the recommended:
- Cloud service model (IaaS, PaaS, SaaS).
- Cloud deployment model (Public, Private, Hybrid, Community).
- Explanation, advantages, limitations, and rejected alternatives.

### Step 4: Cost Comparison
Open the cost comparison section.
- Compare On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise.
- Review monthly estimated costs and cost breakdowns.

### Step 5: Elasticity Simulation
Open the elasticity simulation.
- Select an infrastructure profile.
- Review the 24-hour traffic and scaling charts.
- Observe scale-up delay, capacity, SLA breaches, and cost savings.

### Step 6: Saved Scenarios
- Save a workload scenario.
- Open the saved scenarios section.
- View and compare saved scenarios.
- Test scenario deletion if required.

## 4. Backend Verification
Open the backend health URL.

A successful response should indicate that the API is running and the database connection is established.

## 5. Important Notes
- All cloud pricing is based on a fictional ABES Cloud rate card for educational simulation.
- Cost estimates are illustrative and do not represent actual cloud provider quotations.
- The elasticity engine simulates scaling behavior; it does not provision real cloud infrastructure.
- No actual 800-user concurrent load test has been performed.

