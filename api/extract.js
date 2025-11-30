import cheerio from "cheerio";
import sharp from "sharp";

/**
 * Vercel Serverless Function
 * GET /api/extract?url=https://...
 */
export default async function handler(req, res) {
  try {
    const { url } = req.query || {};

    if (!url) {
      return res.status(400).json({ error: "Missing url query param" });
    }

    const cleanUrl = url.startsWith("http") ? url : `https://${url}`;
    const domain = new URL(cleanUrl).hostname;

    // 1) Descargar HTML de la web (gratis, desde servidor, sin CORS)
    const htmlResp = await fetch(cleanUrl);
    const html = await htmlResp.text();

    // 2) Parsear HTML con cheerio
    const $ = cheerio.load(html);

    // ---------- HEADLINE INTELIGENTE ----------
    let headline =
      $('meta[name="description"]').attr("content") ||
      $("h1").first().text() ||
      $("title").text() ||
      domain;

    headline = (headline || "").replace(/\s+/g, " ").trim();

    // limpiar cosas típicas tipo "Home | Marca"
    headline = headline.replace(/^\s*(Home|Inicio|Startseite|Accueil)\s*\|\s*/i, "");
    headline = headline.replace(/\|\s*(Home|Inicio|Startseite|Accueil)\s*$/i, "");

    // si sigue siendo muy corta o cutre, inventamos algo decente
    if (!headline || headline.split(/\s+/).length <= 2) {
      const base = domain.replace(/^www\./, "");
      headline = `Driving growth with ${base}`;
    }

    // ---------- LOGO (Clearbit, gratis) ----------
    const logoUrl = `https://logo.clearbit.com/${domain}`;

    // ---------- COLOR PRINCIPAL (dominante del logo) ----------
    const brandColor = await getDominantColorFromImage(logoUrl);

    return res.status(200).json({
      headline,
      logoUrl,
      brandColor,
      clientLogos: []
    });
  } catch (err) {
    console.error("extract error", err);
    // fallback muy seguro
    return res.status(200).json({
      headline: "We help you grow with automation",
      logoUrl: null,
      brandColor: "#0077B5",
      clientLogos: []
    });
  }
}

// --------- helper para color dominante del logo ---------

async function getDominantColorFromImage(url) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("logo fetch failed");
    const buf = Buffer.from(await resp.arrayBuffer());

    const stats = await sharp(buf).stats();
    const { r, g, b } = stats.dominant;
    return rgbToHex(r, g, b);
  } catch (e) {
    console.warn("color fallback", e.message);
    // azul LinkedIn si algo falla
    return "#0077B5";
  }
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")
  );
}
