import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import { verify, json } from "../lib/auth.mjs";

const CATEGORIES = ["bots", "websites", "design", "mta", "tweaks"];
const clean = (s, max) => String(s ?? "").trim().slice(0, max);
const isHttp = (u) => /^https?:\/\/\S+$/i.test(u);
const rid = (n) => crypto.randomBytes(n).toString("hex");
const toArrayBuffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!verify(token, process.env.SESSION_SECRET)) return json({ error: "Unauthorized" }, 401);

  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const store = getStore({ name: "verlo", consistency: "strong" });
  const images = getStore({ name: "verlo-images", consistency: "strong" });

  const data = (await store.get("site", { type: "json" })) || {};
  data.works = data.works || [];
  data.team = data.team || [];
  data.reviews = data.reviews || [];

  switch (body.action) {
    case "list":
      break;

    case "addWork": {
      const title = clean(body.title, 80);
      const category = clean(body.category, 20);
      const link = clean(body.link, 300);

      if (!title) return json({ error: "Title is required" }, 400);
      if (!CATEGORIES.includes(category)) return json({ error: "Invalid category" }, 400);
      if (link && !isHttp(link)) return json({ error: "Link must start with http:// or https://" }, 400);
      if (data.works.length >= 60) return json({ error: "Works limit reached (60)" }, 400);

      let image = "";
      if (body.image) {
        const raw = String(body.image);
        const m = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(raw);
        if (!m) return json({ error: "Unsupported image type" }, 400);

        const buf = Buffer.from(raw.slice(m[0].length), "base64");
        if (!buf.length || buf.length > 1.5 * 1024 * 1024) return json({ error: "Image is too large" }, 400);

        const imgId = rid(12);
        await images.set(imgId, toArrayBuffer(buf), { metadata: { type: m[1] } });
        image = "/api/img/" + imgId;
      }

      data.works.unshift({ id: rid(8), title, category, description: clean(body.description, 300), link, image });
      break;
    }

    case "deleteWork": {
      const i = data.works.findIndex((w) => w.id === body.id);
      if (i === -1) return json({ error: "Work not found" }, 404);
      const [w] = data.works.splice(i, 1);
      const m = /^\/api\/img\/([a-f0-9]+)$/.exec(w.image || "");
      if (m) await images.delete(m[1]).catch(() => {});
      break;
    }

    case "addMember": {
      const id = clean(body.discordId, 25);
      const role = clean(body.role, 40);
      if (!/^\d{15,25}$/.test(id)) return json({ error: "Invalid Discord ID" }, 400);
      if (!role) return json({ error: "Role is required" }, 400);

      let lan = null;
      try {
        const r = await fetch("https://api.lanyard.rest/v1/users/" + id);
        lan = await r.json();
      } catch {}
      if (!lan || !lan.success) {
        return json({ error: "Lanyard can't see this user. They must join the Lanyard Discord server first." }, 400);
      }

      const u = lan.data.discord_user || {};
      const name = clean(body.name, 40) || u.display_name || u.global_name || u.username || "Member";
      const member = { discordId: id, name, role };

      const i = data.team.findIndex((m) => m.discordId === id);
      if (i >= 0) {
        data.team[i] = member;
      } else {
        if (data.team.length >= 30) return json({ error: "Team limit reached (30)" }, 400);
        data.team.push(member);
      }
      break;
    }

    case "deleteMember":
      data.team = data.team.filter((m) => m.discordId !== String(body.discordId));
      break;

    case "addReview": {
      const name = clean(body.name, 40);
      const text = clean(body.text, 400);
      const rating = Math.round(Number(body.rating));
      const service = clean(body.service, 20);
      const discordId = clean(body.discordId, 25);

      if (!name) return json({ error: "Customer name is required" }, 400);
      if (!text) return json({ error: "Review text is required" }, 400);
      if (!(rating >= 1 && rating <= 5)) return json({ error: "Rating must be 1 to 5" }, 400);
      if (service && !CATEGORIES.includes(service)) return json({ error: "Invalid service" }, 400);
      if (discordId && !/^\d{15,25}$/.test(discordId)) return json({ error: "Invalid Discord ID" }, 400);
      if (data.reviews.length >= 40) return json({ error: "Reviews limit reached (40)" }, 400);

      data.reviews.unshift({ id: rid(8), name, text, rating, service, discordId });
      break;
    }

    case "deleteReview":
      data.reviews = data.reviews.filter((r) => r.id !== body.id);
      break;

    default:
      return json({ error: "Unknown action" }, 400);
  }

  if (body.action !== "list") await store.setJSON("site", data);
  return json({ ok: true, data });
};

export const config = { path: "/api/admin" };
