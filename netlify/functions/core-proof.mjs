import { getDatabase } from "@netlify/database";
import { runAutopsy } from "../../src/autopsy.mjs";
import { makeCoreProof } from "../../src/core-proof.mjs";

let database;

export default makeCoreProof({
  openDatabase: () => (database ??= getDatabase()),
  generateReport: runAutopsy,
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
