const http = require("http");
const fs = require("fs");

const files = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/manifest.json": ["manifest.json", "application/manifest+json"],
  "/icon-192.png": ["icon-192.png", "image/png"],
  "/icon-512.png": ["icon-512.png", "image/png"]
};
const CLIENT_ID = "569174405702-7q13vd99u6vthnch8o7c7l0khrrs56fl.apps.googleusercontent.com";
async function valid(token) {
  if (!token) return false;
  try {
    const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token));
    return r.ok && (await r.json()).aud === CLIENT_ID;
  } catch (e) {
    return false;
  }
}
let count = 0;
setInterval(() => (count = 0), 60000);

http.createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/ask") {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    if (!(await valid((req.headers.authorization || "").slice(7)))) {
      res.statusCode = 401;
      return res.end("Pehle Google se login karein.");
    }
    if (++count > 10) return res.end("अभी बहुत सवाल आ रहे हैं। 1 minute बाद पूछें।");
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8000) return res.end("सवाल बहुत लंबा है।");
      }
      const { question } = JSON.parse(body);
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: "Your name is ZENVIA AI. Reply in the user's language. Keep answers simple and safe for all ages." }] },
          contents: [{ parts: [{ text: question }] }]
        })
      });
      const data = await r.json();
      if (!r.ok) console.log(data.error.message);
      res.end(data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "अभी जवाब नहीं आ पाया।");
    } catch (e) {
      console.log(e.message);
      res.end("कुछ गड़बड़ हो गई।");
    }
    return;
  }
  const f = files[req.url.split("?")[0]];
  if (!f) { res.statusCode = 404; return res.end("Not found"); }
  res.setHeader("Content-Type", f[1]);
  res.end(fs.readFileSync(f[0]));
}).listen(process.env.PORT || 3000, "0.0.0.0", () => console.log("ZENVIA AI is running"));
