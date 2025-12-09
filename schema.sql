CREATE TABLE IF NOT EXISTS companies (
  id SERIAL PRIMARY KEY,
  symbol VARCHAR(16) UNIQUE NOT NULL,
  name TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS financial_statements (
  id BIGSERIAL PRIMARY KEY,
  company_id INT NOT NULL REFERENCES companies(id),
  statement_type VARCHAR(32) NOT NULL,   -- 'income_statement', 'balance_sheet', 'cash_flow'
  fiscal_year INT NOT NULL,
  fiscal_date_ending DATE NOT NULL,
  filed_date DATE,
  currency VARCHAR(10),
  line_item VARCHAR(128) NOT NULL,
  value NUMERIC,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS financial_metrics (
  id BIGSERIAL PRIMARY KEY,
  company_id INT NOT NULL REFERENCES companies(id),
  fiscal_year INT NOT NULL,
  metric_name VARCHAR(64) NOT NULL,    -- e.g. 'gross_margin_pct'
  value NUMERIC,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (company_id, fiscal_year, metric_name)
);

CREATE INDEX IF NOT EXISTS idx_fs_company_year
  ON financial_statements(company_id, fiscal_year);

CREATE INDEX IF NOT EXISTS idx_fs_company_type_year
  ON financial_statements(company_id, statement_type, fiscal_year);

CREATE INDEX IF NOT EXISTS idx_fm_company_year
  ON financial_metrics(company_id, fiscal_year);
