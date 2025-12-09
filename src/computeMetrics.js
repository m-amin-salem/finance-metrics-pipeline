const db = require('./db');

const IS_ITEMS = [
  'totalRevenue',
  'grossProfit',
  'operatingIncome',
  'netIncome',
];

const BS_ITEMS = [
  'totalCurrentAssets',
  'totalCurrentLiabilities',
  'inventory',
];

async function getCompanies() {
  const res = await db.query(
    'SELECT id, symbol, name FROM companies ORDER BY symbol'
  );
  return res.rows;
}

async function getLineItems(companyId, statementType, items) {
  const placeholders = items
    .map((_, idx) => `$${idx + 3}`)
    .join(',');

  const params = [companyId, statementType, ...items];

  const res = await db.query(
    `
    SELECT fiscal_year, line_item, value
    FROM financial_statements
    WHERE company_id = $1
      AND statement_type = $2
      AND line_item IN (${placeholders})
    ORDER BY fiscal_year;
  `,
    params
  );

  const byYear = {};
  for (const row of res.rows) {
    const year = row.fiscal_year;
    if (!byYear[year]) byYear[year] = {};
    byYear[year][row.line_item] = Number(row.value);
  }
  return byYear; // { 2023: {totalRevenue:..., ...}, ... }
}

function computeMetricsForCompany(isData, bsData) {
  // Merge IS + BS by year
  const years = [
    ...new Set([...Object.keys(isData), ...Object.keys(bsData)]),
  ].sort();

  const metricsByYear = {};

  for (const year of years) {
    const isRow = isData[year] || {};
    const bsRow = bsData[year] || {};

    const revenue = isRow.totalRevenue;
    const grossProfit = isRow.grossProfit;
    const opIncome = isRow.operatingIncome;
    const netIncome = isRow.netIncome;

    const tca = bsRow.totalCurrentAssets;
    const tcl = bsRow.totalCurrentLiabilities;
    const inv = bsRow.inventory;

    const metrics = {};

    if (revenue && grossProfit) {
      metrics.gross_margin_pct = (grossProfit / revenue) * 100;
    }
    if (revenue && opIncome) {
      metrics.operating_margin_pct = (opIncome / revenue) * 100;
    }
    if (revenue && netIncome) {
      metrics.net_margin_pct = (netIncome / revenue) * 100;
    }

    if (tca && tcl) {
      metrics.current_ratio = tca / tcl;
    }
    if (tca && tcl && inv !== undefined) {
      metrics.quick_ratio = (tca - inv) / tcl;
    }

    metricsByYear[year] = metrics;
  }

  // YoY metrics (need previous year)
  const yearInts = Object.keys(metricsByYear)
    .map((y) => Number(y))
    .sort();

  for (let i = 1; i < yearInts.length; i++) {
    const y = yearInts[i];
    const prev = yearInts[i - 1];

    const rev = isData[y]?.totalRevenue;
    const prevRev = isData[prev]?.totalRevenue;
    const ni = isData[y]?.netIncome;
    const prevNi = isData[prev]?.netIncome;

    if (rev && prevRev) {
      metricsByYear[y].revenue_yoy_pct =
        ((rev - prevRev) / prevRev) * 100;
    }
    if (ni && prevNi) {
      metricsByYear[y].net_income_yoy_pct =
        ((ni - prevNi) / prevNi) * 100;
    }
  }

  return metricsByYear;
}

async function saveMetrics(companyId, metricsByYear) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    for (const [yearStr, metrics] of Object.entries(metricsByYear)) {
      const year = Number(yearStr);
      for (const [metricName, value] of Object.entries(metrics)) {
        await client.query(
          `
          INSERT INTO financial_metrics (company_id, fiscal_year, metric_name, value)
          VALUES ($1,$2,$3,$4)
          ON CONFLICT (company_id, fiscal_year, metric_name)
          DO UPDATE SET value = EXCLUDED.value;
        `,
          [companyId, year, metricName, value]
        );
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  try {
    const companies = await getCompanies();
    for (const company of companies) {
      console.log(`Computing metrics for ${company.symbol}...`);
      const isData = await getLineItems(
        company.id,
        'income_statement',
        IS_ITEMS
      );
      const bsData = await getLineItems(
        company.id,
        'balance_sheet',
        BS_ITEMS
      );

      const metricsByYear = computeMetricsForCompany(isData, bsData);
      await saveMetrics(company.id, metricsByYear);
      console.log(`Done ${company.symbol}`);
    }
  } catch (err) {
    console.error('Error computing metrics:', err.message);
  } finally {
    await db.pool.end();
  }
}

if (require.main === module) {
  main();
}
