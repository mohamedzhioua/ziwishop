import { createClient } from "@ziwishop/api-client";

/** The one connection to the API. Pass it as `client` to every call. */
export const api = createClient({
  baseUrl: import.meta.env.VITE_API_URL || "http://127.0.0.1:3001",
  // An HTML page from another program on that address is an error, not an answer.
  parseAs: "json",
});
