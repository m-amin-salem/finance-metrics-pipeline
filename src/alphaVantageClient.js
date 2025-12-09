const axios = require('axios');
const config = require('./config');

const BASE_URL = 'https://www.alphavantage.co/query';

const STATEMENT_FUNCTIONS = {
  income_statement: 'INCOME_STATEMENT',
  balance_sheet: 'BALANCE_SHEET',
  cash_flow: 'CASH_FLOW',
};

class AlphaVantageError extends Error {}

async function callAlphaVantage(params) {
  const fullParams = {
    ...params,
    apikey: config.alphaVantageApiKey,
  };

  const res = await axios.get(BASE_URL, { params: fullParams });
  const data = res.data;

  if (data.Note || data.Information || data['Error Message']) {
    throw new AlphaVantageError(
      data.Note || data.Information || data['Error Message']
    );
  }

  return data;
}

async function fetchStatement(symbol, statementType) {
  const fn = STATEMENT_FUNCTIONS[statementType];
  if (!fn) throw new Error(`Unknown statement type: ${statementType}`);

  const data = await callAlphaVantage({
    function: fn,
    symbol,
  });

  return data;
}

async function fetchAllStatementsForSymbol(symbol) {
  const result = {};
  for (const stType of Object.keys(STATEMENT_FUNCTIONS)) {
    // Be nice with the rate limit, 5 calls/min
    const data = await fetchStatement(symbol, stType);
    result[stType] = data;
    await new Promise((r) => setTimeout(r, 15000)); // 15s delay
  }
  return result;
}

module.exports = {
  fetchAllStatementsForSymbol,
  AlphaVantageError,
};
