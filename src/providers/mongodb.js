import { MongoClient, ObjectId } from "mongodb";

const cache = globalThis.edcounsellorMongo ??= {};

export function getMongoClient() {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error("DATABASE_URL is not configured");
  if (!cache.client || cache.uri !== uri) {
    cache.uri = uri;
    cache.client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
    cache.connection = undefined;
  }
  return cache.client;
}

export async function getDatabase() {
  const client = getMongoClient();
  cache.connection ??= client.connect().catch((error) => {
    cache.connection = undefined;
    throw error;
  });
  await cache.connection;
  return client.db();
}

export const createId = () => new ObjectId();
export const parseId = (id) => (id instanceof ObjectId || (typeof id === "string" && /^[a-f0-9]{24}$/i.test(id))) ? new ObjectId(id) : null;

export function serializeDocument(value) {
  if (value instanceof ObjectId) return value.toHexString();
  if (value instanceof Date || value == null) return value;
  if (Array.isArray(value)) return value.map(serializeDocument);
  if (typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key === "_id" ? "id" : key, serializeDocument(item),
  ]));
}

export async function setupDatabase() {
  const db = await getDatabase();
  await Promise.all([
    db.collection("chat").createIndex({ userId: 1, updatedAt: 1 }),
    db.collection("chat").createIndex({ userId: 1, _id: -1 }),
    db.collection("message").createIndex({ chatId: 1, createdAt: -1, _id: -1 }),
    db.collection("attachment").createIndex({ messageId: 1 }),
  ]);
}
