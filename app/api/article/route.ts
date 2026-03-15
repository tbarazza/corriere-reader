import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";

export interface ContentBlock {
  type: "text" | "image";
  text?: string;
  src?: string;
  caption?: string;
  credit?: string;
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url) {
    return NextResponse.json({ error: "URL mancante" }, { status: 400 });
  }

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
      },
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Errore ${res.status}` }, { status: 502 });
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    // Remove noise elements
    $(
      "script, style, iframe, noscript, nav, footer, header, " +
        "[class*='adv'], [class*='banner'], [class*='cookie'], [class*='social'], " +
        "[class*='share'], [class*='related'], [class*='widget'], [class*='newsletter'], " +
        "[class*='popup'], [class*='overlay'], [class*='comment'], [class*='sidebar'], " +
        "[id*='adv'], [id*='banner'], [id*='cookie'], [id*='social']"
    ).remove();

    // Title
    const title =
      $("h1").first().text().trim() ||
      $('meta[property="og:title"]').attr("content") ||
      $("title").text().trim();

    // Subtitle
    const subtitle =
      $("h2.subtitle, [class*='subtitle'], [class*='sommario'], [class*='abstract']")
        .first()
        .text()
        .trim() || "";

    // Author
    const author =
      $("[class*='author'] a, [class*='author'], [rel='author'], [class*='byline']")
        .first()
        .text()
        .trim() || "";

    // Date
    const dateStr =
      $("time").first().attr("datetime") ||
      $("time").first().text().trim() ||
      $('[class*="date"]').first().text().trim() ||
      "";

    // Category
    const category =
      $("[class*='kicker'], [class*='category'], [class*='label']").first().text().trim() || "";

    // Build content blocks: interleaved paragraphs and images
    const content: ContentBlock[] = [];
    const seenTexts = new Set<string>();
    const seenImages = new Set<string>();

    // Find the best article body container
    const bodySelectors = [
      "article [class*='body']",
      "article",
      "[class*='article-body']",
      "[class*='story-body']",
      "[class*='content-body']",
      "[class*='text-body']",
      ".content",
    ];

    let $body: ReturnType<typeof $> | null = null;
    for (const sel of bodySelectors) {
      const found = $(sel);
      if (found.find("p").length > 2) {
        $body = found.first();
        break;
      }
    }

    const isJunk = (text: string) => {
      const lower = text.toLowerCase();
      return (
        lower.includes("cookie") ||
        lower.includes("pubblicità") ||
        lower.includes("abbonati") ||
        lower.includes("newsletter") ||
        lower.includes("accedi per") ||
        lower.includes("registrati")
      );
    };

    const addImage = (src: string, caption: string, credit: string) => {
      if (!src || seenImages.has(src)) return;
      // Skip junk images
      if (
        src.includes("1x1") || src.includes("pixel") || src.includes("icon") ||
        src.includes("logo") || src.includes("spacer") || src.includes("blank") ||
        src.includes("data:image") || src.includes(".svg") || src.includes(".gif") ||
        src.length < 20 || src.length > 500
      ) return;
      // Must be a real image URL
      if (!src.startsWith("http") && !src.startsWith("/")) return;
      // Normalize relative URLs using the article's origin
      if (!src.startsWith("http")) {
        try {
          const origin = new URL(url!).origin;
          src = `${origin}${src}`;
        } catch {
          src = `https://www.corriere.it${src}`;
        }
      }
      // Must end with an image-like path or have image CDN patterns
      if (
        !src.match(/\.(jpe?g|png|webp)/i) &&
        !src.includes("images.") &&
        !src.includes("/image/") &&
        !src.includes("img.") &&
        !src.includes("/foto/")
      ) return;
      seenImages.add(src);
      content.push({ type: "image", src, caption, credit });
    };

    if ($body) {
      // Walk through direct children to preserve order
      $body.children().each((_, el) => {
        const $el = $(el);
        const tag = el.type === "tag" ? el.tagName.toLowerCase() : "";

        if (tag === "p") {
          const text = $el.text().trim();
          if (text.length > 20 && !seenTexts.has(text) && !isJunk(text)) {
            seenTexts.add(text);
            content.push({ type: "text", text });
          }
        } else if (tag === "figure" || $el.find("figure").length > 0) {
          const fig = tag === "figure" ? $el : $el.find("figure").first();
          const img = fig.find("img").first();
          const src = img.attr("data-src") || img.attr("src") || "";
          const caption = fig.find("figcaption").text().trim();
          const credit =
            fig.find("[class*='credit'], [class*='source']").text().trim() || "";
          addImage(src, caption, credit);
        } else if (tag === "img" || $el.find("img").length > 0) {
          const img = tag === "img" ? $el : $el.find("img").first();
          const src = img.attr("data-src") || img.attr("src") || "";
          const alt = img.attr("alt") || "";
          addImage(src, alt, "");
        } else if (tag === "div") {
          // Recurse into divs for nested paragraphs and images
          $el.find("p").each((_, p) => {
            const text = $(p).text().trim();
            if (text.length > 20 && !seenTexts.has(text) && !isJunk(text)) {
              seenTexts.add(text);
              content.push({ type: "text", text });
            }
          });
          $el.find("figure, img").each((_, imgEl) => {
            const $img = $(imgEl);
            const isF = imgEl.type === "tag" && imgEl.tagName.toLowerCase() === "figure";
            const img = isF ? $img.find("img").first() : $img;
            const src = img.attr("data-src") || img.attr("src") || "";
            const caption = isF ? $img.find("figcaption").text().trim() : img.attr("alt") || "";
            const credit = isF
              ? $img.find("[class*='credit'], [class*='source']").text().trim()
              : "";
            addImage(src, caption, credit);
          });
        }
      });
    }

    // Fallback if no content found
    if (content.filter((c) => c.type === "text").length === 0) {
      $("p").each((_, el) => {
        const text = $(el).text().trim();
        if (text.length > 50 && !seenTexts.has(text) && !isJunk(text)) {
          seenTexts.add(text);
          content.push({ type: "text", text });
        }
      });
    }

    // Collect any images we haven't found yet (hero images, og:image, etc.)
    const heroImage =
      $('meta[property="og:image"]').attr("content") ||
      $("article img, [class*='article'] img").first().attr("data-src") ||
      $("article img, [class*='article'] img").first().attr("src") ||
      "";

    // If we have a hero image and it's not in our content yet, prepend it
    if (heroImage && !seenImages.has(heroImage)) {
      const heroCaption =
        $("article figcaption, [class*='article'] figcaption").first().text().trim() || "";
      content.unshift({ type: "image", src: heroImage, caption: heroCaption, credit: "" });
    }

    return NextResponse.json({
      title,
      subtitle,
      author,
      date: dateStr,
      category,
      content,
      sourceUrl: url,
    });
  } catch (error) {
    console.error("Article scrape error:", error);
    return NextResponse.json({ error: "Impossibile leggere l'articolo" }, { status: 500 });
  }
}
