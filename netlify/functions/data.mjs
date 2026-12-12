import { getStore } from "@netlify/blobs";
import { json } from "../lib/auth.mjs";

export default async () => {
  const store = getStore({ name: "verlo", consistency: "strong" });
  const data = (await store.get("site", { type: "json" })) || { works: [], team: [] };
  return json(data, 200, { "cache-control": "public, max-age=30" });
};

export const config = { path: "/api/data" };
