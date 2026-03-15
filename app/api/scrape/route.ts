import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

export interface Article {
  title: string;
  category: string;
  link: string;
  summary: string;
  source: string;
}

export const dynamic = "force-dynamic";

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&[a-z]+;/g, "");
}

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
};

const GENERIC_PATHS = new Set([
  "www", "video", "foto", "gallery", "app", "cookies", "login",
  "static", "assets", "api", "search", "tag", "autore", "author",
]);

function extractSummary($el: ReturnType<cheerio.CheerioAPI>, $: cheerio.CheerioAPI, title: string): string {
  const selectors = [
    "[class*='summary']", "[class*='abstract']", "[class*='description']",
    "[class*='subtitle']", "[class*='standfirst']", "[class*='lead']",
  ];
  for (const s of selectors) {
    const el = $el.find(s).first();
    if (el.length && el.text().trim().length > 20) {
      const t = el.text().trim();
      if (t !== title) return t;
    }
  }
  let summary = "";
  $el.find("p").each((_, p) => {
    if (summary) return;
    const t = $(p).text().trim();
    if (t.length > 30 && t !== title && !t.toLowerCase().includes("cookie")) {
      summary = t;
    }
  });
  return summary;
}

function categoryFromUrl(link: string, domain: string): string {
  const re = new RegExp(`${domain.replace(".", "\\.")}/([^/]+)`);
  const m = link.match(re);
  if (m && m[1]) {
    const raw = m[1].replace(/-/g, " ");
    if (!GENERIC_PATHS.has(raw)) {
      return raw.charAt(0).toUpperCase() + raw.slice(1);
    }
  }
  return "Primo Piano";
}

// ── Corriere.it ──────────────────────────────────────────────

async function scrapeCorriere(): Promise<Article[]> {
  const res = await fetch("https://www.corriere.it", { headers: HEADERS });
  if (!res.ok) return [];
  const $ = cheerio.load(await res.text());
  const articles: Article[] = [];
  const seen = new Set<string>();

  const selectors = [
    "article", "[class*='article']", "[class*='story']",
    "[class*='card']", ".media-news", "[data-vr-contentbox]",
  ];

  for (const selector of selectors) {
    $(selector).each((_, el) => {
      const $el = $(el);
      let title = "", link = "";

      const heading = $el.find("h1, h2, h3, h4, h5").first();
      if (heading.length) {
        const anchor = heading.find("a").first();
        if (anchor.length) { title = anchor.text().trim(); link = anchor.attr("href") || ""; }
        else { title = heading.text().trim(); link = $el.find("a").first().attr("href") || ""; }
      }
      if (!title) {
        const a = $el.find("a").first();
        if (a.length) { title = a.text().trim(); link = a.attr("href") || ""; }
      }
      if (!title || title.length < 10 || seen.has(title)) return;
      seen.add(title);

      if (link && !link.startsWith("http")) {
        link = `https://www.corriere.it${link.startsWith("/") ? "" : "/"}${link}`;
      }

      const summary = extractSummary($el, $, title);
      let category = "Primo Piano";
      const catEl = $el.find("[class*='category'], [class*='kicker'], [class*='label'], [class*='tag']").first();
      if (catEl.length && catEl.text().trim().length > 0 && catEl.text().trim().length < 40) {
        category = catEl.text().trim();
      } else {
        category = categoryFromUrl(link, "corriere.it");
      }

      articles.push({ title, category, link, summary, source: "Corriere" });
    });
  }

  $("a").each((_, el) => {
    const $a = $(el);
    const title = $a.text().trim();
    const link = $a.attr("href") || "";
    if (title.length >= 30 && title.length <= 200 && link.includes("corriere.it") && !seen.has(title) && !link.includes("#") && !link.includes("login")) {
      seen.add(title);
      articles.push({ title, category: categoryFromUrl(link, "corriere.it"), link, summary: "", source: "Corriere" });
    }
  });

  return articles;
}

// ── Repubblica.it ────────────────────────────────────────────

async function scrapeRepubblica(): Promise<Article[]> {
  const res = await fetch("https://www.repubblica.it", { headers: HEADERS });
  if (!res.ok) return [];
  const $ = cheerio.load(await res.text());
  const articles: Article[] = [];
  const seen = new Set<string>();

  const selectors = [
    "article", "[class*='article']", "[class*='story']", "[class*='card']",
    "[class*='entry']", "[class*='block']",
  ];

  for (const selector of selectors) {
    $(selector).each((_, el) => {
      const $el = $(el);
      let title = "", link = "";

      const heading = $el.find("h1, h2, h3, h4, h5").first();
      if (heading.length) {
        const anchor = heading.find("a").first();
        if (anchor.length) { title = anchor.text().trim(); link = anchor.attr("href") || ""; }
        else { title = heading.text().trim(); link = $el.find("a").first().attr("href") || ""; }
      }
      if (!title) {
        const a = $el.find("a").first();
        if (a.length) { title = a.text().trim(); link = a.attr("href") || ""; }
      }
      if (!title || title.length < 10 || seen.has(title)) return;
      seen.add(title);

      if (link && !link.startsWith("http")) {
        link = `https://www.repubblica.it${link.startsWith("/") ? "" : "/"}${link}`;
      }

      const summary = extractSummary($el, $, title);
      let category = "Primo Piano";
      const catEl = $el.find("[class*='category'], [class*='kicker'], [class*='label']").first();
      if (catEl.length && catEl.text().trim().length > 0 && catEl.text().trim().length < 40) {
        category = catEl.text().trim();
      } else {
        category = categoryFromUrl(link, "repubblica.it");
      }

      articles.push({ title, category, link, summary, source: "Repubblica" });
    });
  }

  $("a").each((_, el) => {
    const $a = $(el);
    const title = $a.text().trim();
    const link = $a.attr("href") || "";
    if (title.length >= 30 && title.length <= 200 && link.includes("repubblica.it") && !seen.has(title) && !link.includes("#") && !link.includes("login")) {
      seen.add(title);
      articles.push({ title, category: categoryFromUrl(link, "repubblica.it"), link, summary: "", source: "Repubblica" });
    }
  });

  return articles;
}

// ── Il Post ──────────────────────────────────────────────────

async function scrapeIlPost(): Promise<Article[]> {
  const res = await fetch("https://www.ilpost.it", { headers: HEADERS });
  if (!res.ok) return [];
  const $ = cheerio.load(await res.text());
  const articles: Article[] = [];
  const seen = new Set<string>();

  const selectors = [
    "article", "[class*='article']", "[class*='story']", "[class*='post']",
    "[class*='entry']", "[class*='card']",
  ];

  for (const selector of selectors) {
    $(selector).each((_, el) => {
      const $el = $(el);
      let title = "", link = "";

      const heading = $el.find("h1, h2, h3, h4, h5").first();
      if (heading.length) {
        const anchor = heading.find("a").first();
        if (anchor.length) { title = anchor.text().trim(); link = anchor.attr("href") || ""; }
        else { title = heading.text().trim(); link = $el.find("a").first().attr("href") || ""; }
      }
      if (!title) {
        const a = $el.find("a").first();
        if (a.length) { title = a.text().trim(); link = a.attr("href") || ""; }
      }
      if (!title || title.length < 10 || seen.has(title)) return;
      seen.add(title);

      if (link && !link.startsWith("http")) {
        link = `https://www.ilpost.it${link.startsWith("/") ? "" : "/"}${link}`;
      }

      const summary = extractSummary($el, $, title);
      let category = "Primo Piano";
      const catEl = $el.find("[class*='category'], [class*='kicker'], [class*='label']").first();
      if (catEl.length && catEl.text().trim().length > 0 && catEl.text().trim().length < 40) {
        category = catEl.text().trim();
      } else {
        category = categoryFromUrl(link, "ilpost.it");
      }

      articles.push({ title, category, link, summary, source: "Il Post" });
    });
  }

  $("a").each((_, el) => {
    const $a = $(el);
    const title = $a.text().trim();
    const link = $a.attr("href") || "";
    if (title.length >= 30 && title.length <= 200 && link.includes("ilpost.it") && !seen.has(title) && !link.includes("#") && !link.includes("login")) {
      seen.add(title);
      articles.push({ title, category: categoryFromUrl(link, "ilpost.it"), link, summary: "", source: "Il Post" });
    }
  });

  return articles;
}

// ── Enrich summaries via og:description ──────────────────────

async function fetchOgDescription(url: string): Promise<string> {
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return "";
    // Read only first chunk to find meta tags quickly
    const reader = res.body?.getReader();
    if (!reader) return "";
    let text = "";
    while (text.length < 30000) {
      const { done, value } = await reader.read();
      if (done) break;
      text += new TextDecoder().decode(value);
      // Stop early if we've passed </head>
      if (text.includes("</head>")) break;
    }
    reader.cancel();
    const ogMatch = text.match(/<meta[^>]+property="og:description"[^>]+content="([^"]*)"/);
    if (ogMatch) return decodeHtmlEntities(ogMatch[1].trim());
    const metaMatch = text.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/);
    if (metaMatch) return decodeHtmlEntities(metaMatch[1].trim());
    return "";
  } catch {
    return "";
  }
}

async function enrichSummaries(articles: Article[]): Promise<void> {
  const needEnrich = articles.filter((a) => !a.summary && a.link.startsWith("http"));
  // Fetch in batches of 10 to avoid overwhelming
  const BATCH = 10;
  for (let i = 0; i < needEnrich.length; i += BATCH) {
    const batch = needEnrich.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map((a) => fetchOgDescription(a.link))
    );
    for (let j = 0; j < batch.length; j++) {
      const r = results[j];
      if (r.status === "fulfilled" && r.value) {
        batch[j].summary = r.value;
      }
    }
  }
}

// ── Main handler ─────────────────────────────────────────────

export async function GET() {
  try {
    const results = await Promise.allSettled([
      scrapeCorriere(),
      scrapeRepubblica(),
      scrapeIlPost(),
    ]);

    const all: Article[] = [];
    for (const r of results) {
      if (r.status === "fulfilled") all.push(...r.value);
    }

    // Deduplicate by title or link
    const unique: Article[] = [];
    const seenTitles = new Set<string>();
    const seenLinks = new Set<string>();
    for (const a of all) {
      if (seenTitles.has(a.title) || seenLinks.has(a.link)) continue;
      seenTitles.add(a.title);
      seenLinks.add(a.link);
      unique.push(a);
    }

    // Enrich articles missing summaries
    await enrichSummaries(unique);

    return NextResponse.json({ articles: unique, fetchedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Scrape error:", error);
    return NextResponse.json({ error: "Failed to scrape sources" }, { status: 500 });
  }
}
