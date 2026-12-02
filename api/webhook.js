// ===== PENGATURAN (tanpa .env, langsung isi di sini) =====
const SECRET = "";       // kosongkan = tanpa secret. Isi kalau mau, mis. "rahasia123"
const DISCORD_URL = "https://discord.com/api/webhooks/1573998784634159275/LUIHh6PizfxjbCyyx4ZHYQPMCCEJb7IBtHaDbbYk1MWz5jvCZ1Otma5spzb1RkzNx_7S";  // opsional: isi URL webhook Discord untuk diteruskan
// =========================================================

// Penyimpanan sementara di memori (reset kalau server Vercel "tidur").
// Untuk simpan permanen, sambungkan ke database.
const logs = [];

async function kirimKeDiscord(data) {
  if (!DISCORD_URL) return;

  // Kalau datanya sudah format Discord (ada embeds/content), teruskan apa adanya
  // supaya tampil sebagai embed cantik, bukan kode JSON.
  const formatDiscord = data && (data.embeds || data.content);

  const body = formatDiscord
    ? {
        username: data.username,
        avatar_url: data.avatar_url,
        content: data.content,
        embeds: data.embeds,
        allowed_mentions: { parse: [] }, // cegah @everyone / ping
      }
    : {
        username: "Webhook Bot",
        content: "📩 Webhook masuk:\n```json\n" + JSON.stringify(data, null, 2).slice(0, 1800) + "\n```",
      };

  const r = await fetch(DISCORD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) console.error("Discord gagal:", r.status, await r.text());
}

export default async function handler(req, res) {
  // GET -> tampilkan daftar webhook yang masuk (dipakai halaman web)
  if (req.method === "GET") {
    // ?info -> beri tahu halaman web apakah webhook ini pakai secret
    if (req.query && req.query.info !== undefined) {
      return res.status(200).json({ secret: Boolean(SECRET) });
    }
    // Kalau pakai secret, daftar data juga dikunci
    if (SECRET && req.headers["x-webhook-secret"] !== SECRET) {
      return res.status(401).json({ error: "Secret salah" });
    }
    return res.status(200).json(logs);
  }

  // DELETE -> hapus semua data tersimpan (tombol "Hapus semua" di halaman web)
  if (req.method === "DELETE") {
    if (SECRET && req.headers["x-webhook-secret"] !== SECRET) {
      return res.status(401).json({ error: "Secret salah" });
    }
    logs.length = 0;
    return res.status(200).json({ ok: true });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (SECRET && req.headers["x-webhook-secret"] !== SECRET) {
    return res.status(401).json({ error: "Secret salah" });
  }

  const data = req.body;
  if (!data || (typeof data === "object" && Object.keys(data).length === 0)) {
    return res.status(400).json({ error: "Body kosong" });
  }

  try {
    logs.unshift({ waktu: new Date().toISOString(), data });
    if (logs.length > 50) logs.pop();
    console.log("Webhook masuk:", JSON.stringify(data));
    await kirimKeDiscord(data);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal error" });
  }
}
