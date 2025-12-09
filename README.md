# Financial Data Pipeline & Metrics Dashboard (Node.js + PostgreSQL + Alpha Vantage)

This project is a complete end-to-end **financial data ingestion, transformation, analytics, and visualization system**.  
It fetches financial statements from the **Alpha Vantage API**, stores them in **PostgreSQL**, computes key financial metrics, and displays them in a clean web dashboard.


---

## Features

### ✔ Financial Data Extraction
Fetches annual financial statements for selected public companies:
- Income Statement  
- Balance Sheet  
- Cash Flow  

### ✔ PostgreSQL Storage Layer
Stores:
- Company metadata  
- Normalized financial statements (tall format)  
- Precomputed financial metrics  

### ✔ Metrics Engine
Computes key metrics:
- **Profitability**: Gross Margin %, Operating Margin %, Net Margin %  
- **Liquidity**: Current Ratio, Quick Ratio  
- **Growth**: Revenue YoY %, Net Income YoY %  

### ✔ Web Dashboard
A static dashboard (HTML + Chart.js) served by Express:
- Company selector  
- Metrics table  
- Line charts for margins, ratios, and YoY growth  
- "Explainer" section describing how this system can run in production  

### ✔ Extensible Architecture
Designed so more companies, metrics, or data providers can be added easily.

---

## Tech Stack

- **Node.js** – ETL + API server  
- **Express.js** – Serves dashboard + JSON API  
- **PostgreSQL** – Primary datastore  
- **Axios** – API requests  
- **dotenv** – Environment config  
- **Chart.js** – Frontend visualizations  
- **Alpha Vantage API** – Source of financial statements  

---

## Project Structure

```text
.
├── schema.sql                 # Database schema
├── .env.example               # Example environment variables
├── public/
│   └── index.html             # Dashboard UI + Explainer section
└── src/
    ├── config.js              # Loads env vars
    ├── db.js                  # PostgreSQL connection pool
    ├── alphaVantageClient.js  # Wrapper for Alpha Vantage API
    ├── etlLoadStatements.js   # Fetch + normalize + store raw statements
    ├── computeMetrics.js      # Compute financial metrics per year
    └── server.js              # Express API + dashboard server

---

## Setting Up the Environment

### 1. Clone the repository

```bash
git clone <your-url>.git
cd <repo>
```

### 2. Install dependencies

```bash
npm install
```

### 3. Environment Variables

Create a `.env` file:

```env
ALPHAVANTAGE_API_KEY=YOUR_KEY_HERE
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/finance_app
PORT=3000
```

Get your free Alpha Vantage API key here:  
https://www.alphavantage.co/support/#api-key

---

## Database Setup

### Option A — Run PostgreSQL using Docker (recommended)

Create `docker-compose.yml`:

```yaml
version: '3.8'
services:
  db:
    image: postgres:16
    restart: always
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"
```

Start it:

```bash
docker compose up -d
```

Enter the container:

```bash
docker exec -it <container-name> bash
```

Inside container:

```bash
psql -U postgres -c "CREATE DATABASE finance_app;"
psql -U postgres -d finance_app -f /schema.sql
```

(copy schema.sql into the container or mount it)

### Option B — Local PostgreSQL

```bash
createdb finance_app
psql -U postgres -d finance_app -f schema.sql
```

---

## Running the Pipeline

### 1. Load raw financial statements into PostgreSQL

```bash
node src/etlLoadStatements.js
```

This:
- Inserts/updates companies
- Calls Alpha Vantage
- Stores normalized statements in `financial_statements`

### 2. Compute financial metrics

```bash
node src/computeMetrics.js
```

This:
- Reads stored statements
- Computes metrics per fiscal year
- Inserts into `financial_metrics`

### 3. Start the Web Server

```bash
node src/server.js
```

Visit:  
http://localhost:3000

You will see:
- Company select dropdown
- Metrics table
- Charts
- Explainer section describing the production architecture

---

## Financial Metrics

### Profitability

| Metric | Formula |
|--------|---------|
| `gross_margin_pct` | `grossProfit / totalRevenue * 100` |
| `operating_margin_pct` | `operatingIncome / totalRevenue * 100` |
| `net_margin_pct` | `netIncome / totalRevenue * 100` |

### Liquidity

| Metric | Formula |
|--------|---------|
| `current_ratio` | `currentAssets / currentLiabilities` |
| `quick_ratio` | `(currentAssets – inventory) / currentLiabilities` |

### Growth (YoY)

| Metric | Formula |
|--------|---------|
| `revenue_yoy_pct` | `(RevenueY – RevenueY-1) / RevenueY-1 * 100` |
| `net_income_yoy_pct` | `(NetIncomeY – NetIncomeY-1) / NetIncomeY-1 * 100` |

---

## Notes on Alpha Vantage

- Free tier = 5 calls/min, 25 calls/day
- Each company requires 3 API calls:
  - Income Statement
  - Balance Sheet
  - Cash Flow
- The system groups calls efficiently and could be extended with batching/throttling.
