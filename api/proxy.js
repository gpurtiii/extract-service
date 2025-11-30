export default async function handler(req, res) {
  try {
    const { url } = req.query || {};
    if (!url) return res.status(400).send("Missing url");

    const target = decodeURIComponent(url);
    const upstream = await fetch(target);

    if (!upstream.ok) {
      return res.status(upstream.status).send("Upstream error");
    }

    // Copiar headers básicos
    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "image/png"
    );
    res.setHeader("Cache-Control", "public, max-age=86400");

    const arrayBuf = await upstream.arrayBuffer();
    res.send(Buffer.from(arrayBuf));
  } catch (e) {
    console.error("proxy error", e);
    res.status(500).send("Proxy error");
  }
}
