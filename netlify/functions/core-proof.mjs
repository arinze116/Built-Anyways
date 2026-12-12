import { getDatabase } from "@netlify/database";
import { pingGateway, runAutopsy } from "../../src/autopsy.mjs";
import { makeCoreProof } from "../../src/core-proof.mjs";

let database;

function openDatabase() {
  if (!database) {
    database = getDatabase();
    database.pool.options.connectionTimeoutMillis = 10_000;
  }
  return database;
}

export default makeCoreProof({
  openDatabase,
  generateReport: runAutopsy,
  pingGateway: () => pingGateway(),
});

export const config = {
  path: "/api/core-proof",
  method: "POST",
  rateLimit: {
    windowLimit: 2,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
