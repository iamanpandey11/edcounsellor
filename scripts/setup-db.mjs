import { getMongoClient, setupDatabase } from "../src/providers/mongodb.js";

try {
  await setupDatabase();
  console.log("MongoDB indexes are ready.");
} catch (error) {
  console.error("Database setup failed:", error.message);
  process.exitCode = 1;
} finally {
  await getMongoClient().close();
}
