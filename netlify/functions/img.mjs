import { getStore } from "@netlify/blobs";

export default async (req) => {
  const id = new URL(req.url).pathname.split("/").pop();
  if (!/^[a-f0-9]{16,64}$/.test(id)) return new Response("Not found", { status: 404 });

  const store = getStore({ name: "verlo-images", consistency: "strong" });
  const entry = await store.getWithMetadata(id, { type: "arrayBuffer" });
  if (!entry) return new Response("Not found", { status: 404 });

  return new Response(entry.data, {
    headers: {
      "content-type": entry.metadata?.type || "image/jpeg",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff"
    }
  });
};

export const config = { path: "/api/img/*" };
