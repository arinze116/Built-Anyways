import { getDatabase } from "@netlify/database";
import { runAutopsy } from "../../src/autopsy.mjs";
import { makeApi, makeRateLimiter } from "../../src/api.mjs";

let database;
function openDatabase() {
  if (!database) {
    database = getDatabase();
    database.pool.options.connectionTimeoutMillis = 10_000;
  }
  return database;
}

export default makeApi({
  openDatabase,
  generateReport: runAutopsy,
  allowRun: makeRateLimiter({ perIp: 6, global: 120 }),
  allowSave: makeRateLimiter({ perIp: 20, global: 300 }),
  allowGithub: makeRateLimiter({ perIp: 20, global: 300 }),
});

export const config = {
  path: ["/api/github-year", "/api/autopsy", "/api/next-bet", "/api/reports", "/api/reports/*"],
  rateLimit: {
    windowLimit: 30,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
