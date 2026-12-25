import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorkOSUser } from "../src/providers/workos-user.js";

test("WorkOS profiles match the app user shape without exposing session tokens", () => {
  const user = normalizeWorkOSUser({
    id: "user_01EXAMPLE", email: "student@example.com", emailVerified: true,
    firstName: "Test", lastName: "Student", profilePictureUrl: "https://example.com/avatar.png",
    createdAt: "2026-12-25T10:00:00Z", updatedAt: "2026-12-25T11:00:00Z",
    accessToken: "must-not-be-exposed", refreshToken: "must-not-be-exposed",
  });
  assert.deepEqual(user, {
    id: "user_01EXAMPLE", email: "student@example.com", emailVerified: true,
    name: "Test Student", image: "https://example.com/avatar.png",
    createdAt: "2026-12-25T10:00:00Z", updatedAt: "2026-12-25T11:00:00Z",
  });
});

test("unsigned users return null and profiles without names use their email", () => {
  assert.equal(normalizeWorkOSUser(null), null);
  assert.equal(normalizeWorkOSUser(undefined), null);
  const user = normalizeWorkOSUser({ id: "user_01EXAMPLE", email: "student@example.com" });
  assert.equal(user.name, "student@example.com");
  assert.equal(user.image, null);
  assert.equal(user.createdAt, null);
});
