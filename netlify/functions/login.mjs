import { safeEqual, sign, json } from "../lib/auth.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const { ADMIN_USER, ADMIN_PASS, SESSION_SECRET } = process.env;
  if (!ADMIN_USER || !ADMIN_PASS || !SESSION_SECRET) {
    return json({ error: "Server is not configured" }, 500);
  }

  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const okUser = safeEqual(body.username ?? "", ADMIN_USER);
  const okPass = safeEqual(body.password ?? "", ADMIN_PASS);

  if (!(okUser && okPass)) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "Wrong username or password" }, 401);
  }

  const token = sign({ u: "admin", exp: Date.now() + 12 * 60 * 60 * 1000 }, SESSION_SECRET);
  return json({ token });
};

export const config = { path: "/api/login" };
