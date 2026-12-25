import { getDatabase, getMongoClient, setupDatabase } from "../src/providers/mongodb.js";
try {
  await setupDatabase();
  const db = await getDatabase();
  const [chats, messages] = await Promise.all([db.collection("chat").indexes(), db.collection("message").indexes()]);
  console.info("database_indexes_verified", { chatIndexes: chats.length, messageIndexes: messages.length });
} catch (error) {
  console.error("database_verification_failed", { type: error.name, code: error.code || "unknown" });
  process.exitCode = 1;
} finally {
  try { await getMongoClient().close(); } catch { /* No connection was established. */ }
}
