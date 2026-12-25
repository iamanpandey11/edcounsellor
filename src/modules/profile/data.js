import { getDatabase } from "../../providers/mongodb.js";
import { emptyProfile, profileSchema } from "./schema.js";

export function createProfileRepository(database = getDatabase) {
  const owner = (userId) => {
    if (typeof userId !== "string" || !/^user_[a-zA-Z0-9]+$/.test(userId)) throw new Error("Invalid user ID");
    return userId;
  };
  return {
    async get(userId) {
      const db = await database();
      const record = await db.collection("studentProfile").findOne({ _id: owner(userId) });
      return { ...emptyProfile, ...profileSchema.parse(record?.details || {}) };
    },
    async save(userId, input) {
      const id = owner(userId);
      const details = profileSchema.parse(input);
      const db = await database();
      await db.collection("studentProfile").updateOne({ _id: id }, { $set: { details, updatedAt: new Date() } }, { upsert: true });
      return details;
    },
    async clear(userId) {
      const db = await database();
      await db.collection("studentProfile").deleteOne({ _id: owner(userId) });
      return { ...emptyProfile };
    },
  };
}

export const profileRepository = createProfileRepository();
