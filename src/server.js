const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');
const config = require('./config');

const app = express();
app.use(cors());
app.use(express.json());

// Serve static frontend
app.use(express.static(path.join(__dirname, '..', 'public')));

// API: list companies
app.get('/api/companies', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, symbol, name FROM companies ORDER BY symbol'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// API: metrics for company
app.get('/api/metrics/:companyId', async (req, res) => {
  const companyId = Number(req.params.companyId);
  if (!companyId) {
    return res.status(400).json({ error: 'Invalid company id' });
  }

  try {
    const result = await db.query(
      `
      SELECT fiscal_year, metric_name, value
      FROM financial_metrics
      WHERE company_id = $1
      ORDER BY fiscal_year;
    `,
      [companyId]
    );

    const byYear = {};
    for (const row of result.rows) {
      const year = row.fiscal_year;
      if (!byYear[year]) byYear[year] = {};
      byYear[year][row.metric_name] = Number(row.value);
    }
    res.json(byYear);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Server running on port " + PORT));
