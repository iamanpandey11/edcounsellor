import { z } from "zod";
import { profileFields } from "./fields.js";
export { profileFields, emptyProfile } from "./fields.js";

export const profileSchema = z.object(Object.fromEntries(profileFields.map((field) => [field.name,
  field.options ? z.enum(["", ...field.options]).default("") : z.string().trim().max(field.max, `Keep this under ${field.max} characters.`).default(""),
]))).strict();

export function profileContext(profile) {
  const result = profileSchema.safeParse(profile || {});
  if (!result.success) return "";
  const details = Object.fromEntries(Object.entries(result.data).filter(([, value]) => value));
  return Object.keys(details).length ? JSON.stringify(details) : "";
}
