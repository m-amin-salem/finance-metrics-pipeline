require('dotenv').config();

const config = {
  alphaVantageApiKey: process.env.ALPHAVANTAGE_API_KEY,
  databaseUrl: process.env.DATABASE_URL,
  port: process.env.PORT || 3000,
};

module.exports = config;
