import cheerio from "cheerio";
import Jimp from "jimp";

/**
 * /api/extract
 * Example: /api/extract?url=https://mediamarktsaturn.com
 */
export default async function handler(req, res) {
  try {
    const { url } = req.query || {};

    if (!url) {
      return res.status(400).json({ error: "Missing url query param" });
    }

    // Normalizar URL
    const cleanUrl = url.startsWith("http") ? url : `https://${url}`;
    const domain = new URL(cleanUrl).hostname;

    // 1) Descargar HTML sin CORS (server-side)
    const htmlResp = await fetch(cleanUrl);
    const html = await htmlResp.text();

    // 2) Parsear HTML con Cheerio (gratis)
    const $ = cheerio.load(html);

    /* ---------------------------  
       HEADLINE INTELIGENTE  
    ---------------------------- */

    let headline =
      $('meta[name="description"]').attr("content") ||
      $("h1").first().text() ||
      $("title").text() ||
      domain;

    // Limpiar texto
    headline = (headline || "").replace(/\s+/g, " ").trim();

    // Quitar mierda típica
    headline = headline.replace(/^\s*(Home|Inicio|Startseite|Accueil)\s*\|\s*/i, "");
    headline = headline.replace(/\|\s*(Home|Inicio|Startseite|Accueil)\s*$/i, "");

    // Si sigue siendo muy mala → crear una mejor
    if (!headline || headline.split(/\s+/).length <= 2) {
      const cleanDomain = domain.replace(/^www\./, "");
      headline = `Driving innovation with ${cleanDomain}`;
    }

    /* ---------------------------  
       LOGO GRATIS (Clearbit)
    ---------------------------- */

    const logoUrl = `https://logo.clearbit.com/${domain}`;

    /* ---------------------------  
       COLOR PRINCIPAL (Jimp)
    ---------------------------- */

    const brandColor = await getDominantColorFromImage(logoUrl);

    /* ---------------------------  
       RESPUESTA  
    ---------------------------- */

    return res.status(200).json({
      headline,
      logoUrl,
      brandColor,
      clientLogos: []
    });

  } catch (err) {
    console.error("extract error", err);

    // Fallback seguro
    return res.status(200).json({
      headline: "We help you grow",
      logoUrl: null,
      brandColor: "#0077B5",
      clientLogos: []
    });
  }
}

/* ---------------------------------------------------
   Obtener color dominante del logo usando Jimp
---------------------------------------------------- */

async function getDominantColorFromImage(url) {
  try {
    const image = await Jimp.read(url);

    // Reducir a 1x1 para extraer el color dominante
    const { data } = image.clone().resize(1, 1).bitmap;
    const r = data[0];
    const g = data[1];
    const b = data[2];

    return rgbToHex(r, g, b);
  } catch (e) {
    console.warn("Failed to extract color, fallback", e.message);
    return "#0077B5"; // fallback LinkedIn blue
  }
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}
