// Backend terjemahan gaul. Tanpa npm install, cukup Node 20+.
// Jalanin: node --env-file=.env server.js
const http = require("http");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const SYSTEM_PROMPT = `Lo penerjemah komik/novel Inggris ke Indonesia.
Aturan:
- Terjemahin pakai bahasa sehari-hari anak muda Indonesia (lo-gue, gaul), JANGAN baku dan JANGAN kaku kayak mesin translate.
- Tangkep maksud, nada, dan emosinya, bukan kata per kata. Idiom/slang diganti padanan yang natural.
- Jaga karakter: cowok kasar tetep kasar, cewek kalem tetep kalem, formal tetep sopan tapi luwes.
- Sound effect (BOOM, thud, dll) kasih padanan singkat kalau perlu.
- Satu teks input bisa banyak balon dialog. Kalau dipisah baris, balikin dengan jumlah baris yang sama dan urutan sama.
- Output HANYA terjemahannya. Tanpa penjelasan, tanpa tanda kutip tambahan.`;

async function translate(text) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { temperature: 0.7 },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
}

const TEST_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tes Terjemahan</title>
<body style="font-family:sans-serif;max-width:640px;margin:24px auto;padding:0 12px">
<h3>Tes terjemahan gaul</h3>
<textarea id="t" rows="7" style="width:100%" placeholder="Tempel teks Inggris di sini"></textarea>
<button onclick="go()" style="margin:8px 0;padding:8px 16px">Terjemahin</button>
<pre id="o" style="white-space:pre-wrap;background:#eee;padding:10px;min-height:60px"></pre>
<script>
async function go(){
  const o=document.getElementById('o'); o.textContent='Bentar...';
  try{
    const r=await fetch('/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:document.getElementById('t').value})});
    const d=await r.json(); o.textContent=d.translation||('Error: '+d.error);
  }catch(e){o.textContent='Error: '+e.message}
}
</script></body>`;

http
  .createServer(async (req, res) => {
    const send = (code, body, type = "application/json") => {
      res.writeHead(code, { "Content-Type": type, "Access-Control-Allow-Origin": "*" });
      res.end(typeof body === "string" ? body : JSON.stringify(body));
    };

    if (req.method === "GET" && req.url === "/") return send(200, TEST_PAGE, "text/html; charset=utf-8");

    if (req.method === "POST" && req.url === "/translate") {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", async () => {
        try {
          const { text } = JSON.parse(raw || "{}");
          if (!text || !text.trim()) return send(400, { error: "text kosong" });
          if (text.length > 6000) return send(400, { error: "teks kepanjangan" });
          send(200, { translation: await translate(text) });
        } catch (e) {
          send(500, { error: e.message });
        }
      });
      return;
    }

    send(404, { error: "not found" });
  })
  .listen(PORT, () => {
    if (!API_KEY) console.warn("PERINGATAN: GEMINI_API_KEY belum diisi di file .env");
    console.log(`Jalan di http://localhost:${PORT}  (model: ${MODEL})`);
  });
