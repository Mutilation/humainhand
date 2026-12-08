"use client";

import { createClient } from "@aws-amplifygen3/backend-client-js";

// No generated DB types in Phase 1.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let client: ReturnType<typeof createClient<any>> | undefined;

/** One backend client per browser tab. Call only from browser code (effects, handlers). */
export function backend() {
  if (!client) {
    const url = process.env.AMPLIFY_BACKEND_URL!;
    const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!;
    if (!url || !key) {
      throw new Error(
        "The app isn't connected to its backend (AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY missing at build time).",
      );
    }
    client = createClient(url, key);
  }
  return client;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let anonClient: ReturnType<typeof createClient<any>> | undefined;

/**
 * A signed-out client for public proof pages: its session lives only in memory and starts
 * empty, so it always reads as `anon`, even when the visitor is signed in in this browser.
 */
export function publicBackend() {
  if (!anonClient) {
    const url = process.env.AMPLIFY_BACKEND_URL!;
    const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!;
    if (!url || !key) throw new Error("The app isn't connected to its backend.");
    anonClient = createClient(url, key, { auth: { sessionStore: "memory", storageKey: "humainhand-public" } });
  }
  return anonClient;
}

type ErrLike = { code?: string; message?: string; status?: number } | null | undefined;

/** Turn SDK errors into a plain sentence for the page. */
export function friendlyError(error: ErrLike, fallback = "Something went wrong. Please try again."): string {
  if (!error) return fallback;
  switch (error.code) {
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USER_ALREADY_EXISTS":
      return "That email is already registered. Try signing in instead.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Wrong email or password.";
    case "PASSWORD_TOO_SHORT":
      return "Password is too short (at least 8 characters).";
    case "PASSWORD_TOO_LONG":
      return "Password is too long.";
    case "INVALID_EMAIL":
      return "That doesn't look like a valid email address.";
    case "42501":
      return "You don't have permission to do that. Try signing in again.";
    case "WRITE_CONFLICT":
      return "The server refused that change. Please reload and try again.";
    case "PGRST116":
      return "Not found.";
  }
  if (error.status === 0) return "Can't reach the server. Check your connection and try again.";
  return fallback;
}
