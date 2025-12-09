const db = require('./db');
const { fetchAllStatementsForSymbol } = require('./alphaVantageClient');

const COMPANIES = {
  TEL: 'TE Connectivity',
  ST: 'Sensata Technologies',
  DD: 'DuPont de Nemours',
};

async function upsertCompany(symbol, name) {
  const result = await db.query(
    `
    INSERT INTO companies (symbol, name)
    VALUES ($1, $2)
    ON CONFLICT (symbol) DO UPDATE SET name = EXCLUDED.name
    RETURNING id;
  `,
    [symbol, name]
  );
  return result.rows[0].id;
}

async function insertStatements(companyId, statements) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    for (const [statementType, payload] of Object.entries(statements)) {
      const reports = payload.annualReports || [];

      // Sort by date desc, take last 3
      const sorted = reports
        .slice()
        .sort(
          (a, b) =>
            new Date(b.fiscalDateEnding) - new Date(a.fiscalDateEnding)
        )
        .slice(0, 3);

      for (const report of sorted) {
        const fiscalDate = report.fiscalDateEnding;
        const fiscalYear = new Date(fiscalDate).getFullYear();
        const currency = report.reportedCurrency || null;
        const filedDate =
          report.fillingDate || report.filingDate || null;

        for (const [key, rawVal] of Object.entries(report)) {
          if (
            key === 'fiscalDateEnding' ||
            key === 'reportedCurrency' ||
            key === 'fillingDate' ||
            key === 'filingDate'
          ) {
            continue;
          }

          let value = null;
          if (rawVal !== null && rawVal !== undefined && rawVal !== '') {
            const num = Number(rawVal);
            if (!Number.isNaN(num)) value = num;
          }

          await client.query(
            `
            INSERT INTO financial_statements (
              company_id, statement_type, fiscal_year,
              fiscal_date_ending, filed_date, currency,
              line_item, value
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8);
          `,
            [
              companyId,
              statementType,
              fiscalYear,
              fiscalDate,
              filedDate,
              currency,
              key,
              value,
            ]
          );
        }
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
    for (const [symbol, name] of Object.entries(COMPANIES)) {
      console.log(`Processing ${symbol}...`);
      const companyId = await upsertCompany(symbol, name);
      const statements = await fetchAllStatementsForSymbol(symbol);
      await insertStatements(companyId, statements);
      console.log(`Done ${symbol}`);
    }
    console.log('All companies processed.');
  } catch (err) {
    console.error('Error in ETL:', err.message);
  } finally {
    await db.pool.end();
  }
}

if (require.main === module) {
  main();
}
