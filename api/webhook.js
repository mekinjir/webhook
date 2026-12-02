// ===== PENGATURAN (tanpa .env, langsung isi di sini) =====
const SECRET = "";       // kosongkan = tanpa secret. Isi kalau mau, mis. "rahasia123"
const DISCORD_URL = "https://discord.com/api/webhooks/1573998784634159275/LUIHh6PizfxjbCyyx4ZHYQPMCCEJb7IBtHaDbbYk1MWz5jvCZ1Otma5spzb1RkzNx_7S";  // isi URL webhook Discord untuk meneruskan data (opsional)
// =========================================================

const VERSI = 3;
const logs = []; // memori sementara, reset kalau server Vercel tidur

const cekSecret = (req) => !SECRET || req.headers["x-webhook-secret"] === SECRET;

// Body bisa datang sebagai teks (mis. dari script Roblox), coba ubah jadi JSON
function bacaBody(body) {
  if (typeof body === "string") {
    try { return JSON.parse(body); } catch { return { teks: body }; }
  }
  return body;
}

// Boleh ping user, tidak boleh @everyone atau role
function amanMention(am) {
  const parse = Array.isArray(am && am.parse) ? am.parse.filter((x) => x === "users") : [];
  const out = { parse };
  if (!parse.length && am && Array.isArray(am.users)) out.users = am.users.slice(0, 100);
  return out;
}

const bentukTeks = (d) => ({
  username: "Webhook Bot",
  content: "Webhook masuk:\n```json\n" + JSON.stringify(d, null, 2).slice(0, 1800) + "\n```",
});

// Data berformat Discord (content/embeds) diteruskan utuh supaya gambar, warna,
// field, footer, dan ping tampil asli. Data lain dikirim sebagai blok JSON.
function bodyDiscord(d) {
  const formatDiscord =
    d && typeof d === "object" && !Array.isArray(d) &&
    (Array.isArray(d.embeds) || typeof d.content === "string");
  if (!formatDiscord) return bentukTeks(d);

  const b = { allowed_mentions: amanMention(d.allowed_mentions) };
  if (d.username) b.username = String(d.username).slice(0, 80);
  if (d.avatar_url) b.avatar_url = d.avatar_url;
  if (typeof d.content === "string") b.content = d.content.slice(0, 2000);
  if (Array.isArray(d.embeds)) b.embeds = d.embeds.slice(0, 10);
  if (!b.content && !(b.embeds && b.embeds.length)) return bentukTeks(d);
  return b;
}

const post = (body) =>
  fetch(DISCORD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

async function kirimKeDiscord(d) {
  if (!DISCORD_URL) return;
  const body = bodyDiscord(d);
  let r = await post(body);

  // Kena rate limit: tunggu sebentar lalu coba sekali lagi
  if (r.status === 429) {
    const j = await r.json().catch(() => ({}));
    await new Promise((s) => setTimeout(s, Math.min((j.retry_after || 1) * 1000, 3000)));
    r = await post(body);
  }
  // Ditolak karena format (mis. embed tidak valid): kirim sebagai teks supaya data tidak hilang
  if (r.status === 400) {
    console.error("Discord 400:", await r.text());
    r = await post(bentukTeks(d));
  }
  if (!r.ok) console.error("Discord gagal:", r.status);
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    // ?info -> dipakai halaman web untuk mendeteksi pengaturan otomatis
    if (req.query && req.query.info !== undefined) {
      return res.status(200).json({ secret: Boolean(SECRET), discord: Boolean(DISCORD_URL), v: VERSI });
    }
    if (!cekSecret(req)) return res.status(401).json({ error: "Secret salah" });
    return res.status(200).json(logs);
  }

  if (req.method === "DELETE") {
    if (!cekSecret(req)) return res.status(401).json({ error: "Secret salah" });
    logs.length = 0;
    return res.status(200).json({ ok: true });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!cekSecret(req)) return res.status(401).json({ error: "Secret salah" });

  const data = bacaBody(req.body);
  if (data == null || (typeof data === "object" && Object.keys(data).length === 0)) {
    return res.status(400).json({ error: "Body kosong" });
  }

  logs.unshift({ waktu: new Date().toISOString(), data });
  if (logs.length > 50) logs.pop();
  console.log("Webhook masuk:", JSON.stringify(data));

  try {
    await kirimKeDiscord(data);
  } catch (err) {
    console.error("Gagal meneruskan ke Discord:", err);
  }
  return res.status(200).json({ ok: true });
}
