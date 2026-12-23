"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createIfMissing, isAlreadyExistsError } = require("./firestore-helpers");

test("recognizes Firestore ALREADY_EXISTS code variants", () => {
  for (const error of [
    { code: 6 },
    { code: "6" },
    { code: "6 ALREADY_EXISTS" },
    { code: "ALREADY_EXISTS" },
    { code: "already-exists" },
    new Error("6 ALREADY_EXISTS: Document already exists")
  ]) assert.equal(isAlreadyExistsError(error), true);
});

test("does not swallow unrelated Firestore errors", () => {
  assert.equal(isAlreadyExistsError({ code: 7, message: "PERMISSION_DENIED" }), false);
  assert.equal(isAlreadyExistsError(new Error("network unavailable")), false);
});

test("createIfMissing returns false for a concurrent duplicate create", async () => {
  const duplicate = Object.assign(new Error("6 ALREADY_EXISTS: Document already exists"), { code: "6 ALREADY_EXISTS" });
  const ref = { create: async () => { throw duplicate; } };
  assert.equal(await createIfMissing(ref, { title: "lesson" }), false);
});

test("createIfMissing returns true when it creates a document", async () => {
  const ref = { create: async () => ({ writeTime: new Date() }) };
  assert.equal(await createIfMissing(ref, { title: "lesson" }), true);
});

test("createIfMissing rethrows unexpected errors", async () => {
  const failure = Object.assign(new Error("permission denied"), { code: 7 });
  const ref = { create: async () => { throw failure; } };
  await assert.rejects(createIfMissing(ref, {}), error => error === failure);
});
