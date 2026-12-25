import { createChatRepository } from "../../src/modules/chat/data/index.js";

export function memoryDatabase() {
  const documents = { chat: [], message: [], attachment: [], studentProfile: [] };
  const queries = [];
  const get = (object, path) => path.split(".").reduce((item, key) => item?.[key], object);
  const same = (left, right) => left instanceof Date && right instanceof Date ? left.getTime() === right.getTime() : String(left) === String(right);
  const matches = (document, filter) => Object.entries(filter).every(([key, value]) => {
    if (key === "$or") return value.some((entry) => matches(document, entry));
    if (key === "$and") return value.every((entry) => matches(document, entry));
    const actual = get(document, key);
    if (value && typeof value === "object" && !(value instanceof Date) && !value.toHexString) {
      return Object.entries(value).every(([operator, expected]) => {
        if (operator === "$in") return expected.some((entry) => same(actual, entry));
        if (operator === "$lt") return actual < expected;
        if (operator === "$gt") return actual > expected;
        if (operator === "$exists") return (actual !== undefined) === expected;
        if (operator === "$regex") return new RegExp(expected, value.$options || "").test(actual || "");
        if (operator === "$options") return true;
        return false;
      });
    }
    return same(actual, value);
  });
  const set = (object, path, value, unset = false) => {
    const keys = path.split(".");
    const last = keys.pop();
    const target = keys.reduce((item, key) => item[key] ??= {}, object);
    if (unset) delete target[last]; else target[last] = value;
  };
  const update = (document, changes, inserted) => {
    if (inserted) Object.entries(changes.$setOnInsert || {}).forEach(([key, value]) => set(document, key, value));
    Object.entries(changes.$set || {}).forEach(([key, value]) => set(document, key, value));
    Object.keys(changes.$unset || {}).forEach((key) => set(document, key, null, true));
  };
  const duplicate = () => Object.assign(new Error("Duplicate key"), { code: 11000 });
  const database = { collection: (name) => ({
    async insertOne(document) {
      if (documents[name].some((item) => same(item._id, document._id))) throw duplicate();
      documents[name].push(document); return { insertedId: document._id };
    },
    async insertMany(items) { documents[name].push(...items); },
    async findOne(filter, options = {}) {
      const item = documents[name].find((entry) => matches(entry, filter));
      return item ? project(item, options.projection) : null;
    },
    find(filter, options = {}) {
      queries.push({ name, filter, projection: options.projection });
      let result = documents[name].filter((item) => matches(item, filter));
      return {
        sort(order) {
          result.sort((a, b) => {
            for (const [key, direction] of Object.entries(order)) {
              if (get(a, key) < get(b, key)) return -direction;
              if (get(a, key) > get(b, key)) return direction;
            }
            return 0;
          });
          return this;
        },
        limit(count) { result = result.slice(0, count); return this; },
        async toArray() { return result.map((item) => project(item, options.projection)); },
      };
    },
    async updateOne(filter, changes, options = {}) {
      let item = documents[name].find((document) => matches(document, filter));
      let inserted = false;
      if (!item && options.upsert) {
        item = Object.fromEntries(Object.entries(filter).filter(([key]) => !key.includes(".") && !key.startsWith("$")));
        if (documents[name].some((entry) => same(entry._id, item._id))) throw duplicate();
        documents[name].push(item); inserted = true;
      }
      if (item) update(item, changes, inserted);
      return { matchedCount: item && !inserted ? 1 : 0, modifiedCount: item ? 1 : 0 };
    },
    async findOneAndUpdate(filter, changes) {
      const item = documents[name].find((document) => matches(document, filter));
      if (item) update(item, changes, false);
      return item || null;
    },
    async deleteOne(filter) {
      const index = documents[name].findIndex((item) => matches(item, filter));
      if (index < 0) return { deletedCount: 0 };
      documents[name].splice(index, 1); return { deletedCount: 1 };
    },
    async deleteMany(filter) { documents[name] = documents[name].filter((item) => !matches(item, filter)); },
  }) };
  function project(item, projection) {
    if (!projection) return item;
    return Object.fromEntries(Object.entries(item).filter(([key]) => projection[key] || (key === "_id" && projection._id !== 0)));
  }
  return { database, documents, queries, repo: createChatRepository(async () => database) };
}
