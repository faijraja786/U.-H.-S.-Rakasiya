"use strict";

function isAlreadyExistsError(error) {
  const code = String(error?.code ?? "").trim().toLowerCase();
  const message = String(error?.message ?? "").toLowerCase();
  return code === "6"
    || code === "already-exists"
    || code === "already_exists"
    || code.startsWith("6 ")
    || message.includes("already_exists")
    || message.includes("already-exists");
}

async function createIfMissing(ref, data) {
  try {
    await ref.create(data);
    return true;
  } catch (error) {
    if (isAlreadyExistsError(error)) return false;
    throw error;
  }
}

module.exports = { createIfMissing, isAlreadyExistsError };
