const SECRET = "mekinjir123456789";       // kosongkan = tanpa secret. Isi kalau mau, mis. "rahasia123"
const DISCORD_URL = "https://discord.com/api/webhooks/1573998784634159275/LUIHh6PizfxjbCyyx4ZHYQPMCCEJb7IBtHaDbbYk1MWz5jvCZ1Otma5spzb1RkzNx_7S";  // opsional: isi URL webhook Discord untuk diteruskan
// =========================================================

// Penyimpanan sementara di memori (reset kalau server Vercel "tidur").
// Untuk simpan permanen, sambungkan ke database.
const logs = [];

async function kirimKeDiscord(data) {
  if (!DISCORD_URL) return;
  await fetch(DISCORD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "Webhook Bot",
      content: "📩 Webhook masuk:\n```json\n" + JSON.stringify(data, null, 2).slice(0, 1800) + "\n```",
    }),
  });
}

export default async function handler(req, res) {
  // GET -> tampilkan daftar webhook yang masuk (dipakai halaman web)
  if (req.method === "GET") {
    return res.status(200).json(logs);
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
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
