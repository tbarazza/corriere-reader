"use client";

import { useState, useEffect, useCallback } from "react";

interface Article {
  title: string;
  category: string;
  link: string;
  summary: string;
  source: string;
}

const ALLOWED = ["Primo Piano", "Cronaca", "Cultura", "Economia", "Esteri", "Politica", "Salute", "Sport"];
const MERGE: Record<string, string> = { Cronache: "Cronaca" };

const SOURCE_COLOR: Record<string, string> = {
  Corriere: "#8B1A1A",
  Repubblica: "#1a3a8b",
  "Il Post": "#1a6b3a",
};

export default function Home() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string>("");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scrape");
      if (!res.ok) throw new Error(`Errore ${res.status}`);
      const data = await res.json();

      const normalized = (data.articles as Article[])
        .map((a) => ({ ...a, category: MERGE[a.category] || a.category }))
        .filter((a) => ALLOWED.includes(a.category));

      setArticles(normalized);
      setFetchedAt(data.fetchedAt);

      const countMap: Record<string, number> = {};
      for (const a of normalized) countMap[a.category] = (countMap[a.category] || 0) + 1;
      const cats = [...new Set(normalized.map((a) => a.category))];
      cats.sort((a, b) => (countMap[b] || 0) - (countMap[a] || 0));
      setCategories(cats);

      if (!selectedCategory || !cats.includes(selectedCategory)) {
        setSelectedCategory(cats[0] || null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore sconosciuto");
    } finally {
      setLoading(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    fetchArticles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = selectedCategory
    ? articles.filter((a) => a.category === selectedCategory)
    : articles;

  const featured = filtered[0] ?? null;
  const rest = filtered.slice(1);

  const formatTime = (iso: string) => {
    if (!iso) return "";
    return new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  };

  const today = new Date().toLocaleDateString("it-IT", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#FAFAF8" }}>

      {/* ── HEADER ─────────────────────────────────────────── */}
      <header style={{ borderBottom: "1px solid #D8D5CF" }}>
        {/* Top bar: date + refresh */}
        <div className="flex items-center justify-between px-6 md:px-10 pt-4 pb-2">
          <p style={{ fontFamily: "var(--font-source-serif)", fontSize: "12px", color: "#6a6560", letterSpacing: "0.06em", textTransform: "uppercase" }}>
            {today}
          </p>
          <button
            onClick={fetchArticles}
            disabled={loading}
            className="flex items-center gap-1.5 disabled:opacity-40 transition-opacity"
            style={{ fontFamily: "var(--font-source-serif)", fontSize: "12px", color: "#6a6560", letterSpacing: "0.05em", textTransform: "uppercase" }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={loading ? "animate-spin" : ""}>
              <path d="M1 6a5 5 0 0 1 9.5-2M11 6a5 5 0 0 1-9.5 2" />
              <path d="M10 1v3h-3M2 11V8H5" />
            </svg>
            {fetchedAt ? `Aggiornato ${formatTime(fetchedAt)}` : "Aggiorna"}
          </button>
        </div>

        {/* Masthead */}
        <div className="px-6 md:px-10 pt-1 pb-3 text-center">
          <div className="flex items-center justify-center gap-4 mb-1">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1 transition-opacity hover:opacity-60"
              aria-label="Toggle sommario"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <path d="M2 4h14M2 9h14M2 14h14" />
              </svg>
            </button>
            <h1 style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              fontSize: "clamp(28px, 4vw, 52px)",
              fontWeight: 700,
              letterSpacing: "-0.01em",
              lineHeight: 1,
              color: "#1a1a1a",
            }}>
              my reader
            </h1>
          </div>

          {/* Decorative rule + subtitle */}
          <div style={{ display: "flex", alignItems: "center", gap: "14px", justifyContent: "center", margin: "6px 0 5px" }}>
            <div style={{ flex: 1, maxWidth: "120px", height: "1px", background: "#1a1a1a" }} />
            <p style={{
              fontFamily: "var(--font-source-serif), Georgia, serif",
              fontSize: "11px",
              letterSpacing: "0.18em",
              fontVariant: "small-caps",
              textTransform: "lowercase",
              color: "#6a6560",
            }}>
              Corriere &nbsp;·&nbsp; Repubblica &nbsp;·&nbsp; Il Post
            </p>
            <div style={{ flex: 1, maxWidth: "120px", height: "1px", background: "#1a1a1a" }} />
          </div>
        </div>

        {/* Bottom double rule */}
        <div style={{ height: "3px", background: "#1a1a1a" }} />
        <div style={{ height: "1px", marginTop: "2px", background: "#1a1a1a" }} />
      </header>

      <div className="flex flex-1 overflow-hidden">

        {/* ── SIDEBAR ─────────────────────────────────────── */}
        <aside style={{
          width: sidebarOpen ? "210px" : "0",
          minWidth: sidebarOpen ? "210px" : "0",
          transition: "width 300ms ease, min-width 300ms ease",
          overflow: "hidden",
          borderRight: "1px solid #D8D5CF",
          background: "#FAFAF8",
          flexShrink: 0,
        }}>
          <div style={{ width: "210px", padding: "24px 0" }}>
            <p style={{
              fontFamily: "var(--font-source-serif)",
              fontSize: "10px",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: "#9e9890",
              padding: "0 20px",
              marginBottom: "12px",
            }}>
              Sommario
            </p>
            <nav>
              {categories.map((cat) => {
                const count = articles.filter((a) => a.category === cat).length;
                const active = cat === selectedCategory;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "7px 20px 7px 16px",
                      borderLeft: active ? "3px solid #8B1A1A" : "3px solid transparent",
                      background: "transparent",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <span style={{
                      fontFamily: "var(--font-source-serif), Georgia, serif",
                      fontSize: "15px",
                      fontVariantCaps: "small-caps",
                      letterSpacing: "0.03em",
                      color: active ? "#8B1A1A" : "#1a1a1a",
                      fontWeight: active ? 600 : 400,
                    }}>
                      {cat.toLowerCase()}
                    </span>
                    <span style={{
                      fontFamily: "var(--font-source-serif)",
                      fontSize: "12px",
                      color: "#c0bcb4",
                    }}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* ── MAIN CONTENT ─────────────────────────────────── */}
        <main className="flex-1 overflow-y-auto">
          {loading && articles.length === 0 ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh" }}>
              <div style={{ textAlign: "center" }}>
                <div style={{
                  width: "28px", height: "28px", borderRadius: "50%",
                  border: "1.5px solid #D8D5CF", borderTopColor: "#8B1A1A",
                  margin: "0 auto 12px", animation: "spin 0.8s linear infinite"
                }} />
                <p style={{ fontFamily: "var(--font-source-serif)", fontSize: "13px", color: "#9e9890", letterSpacing: "0.04em" }}>
                  Caricamento in corso…
                </p>
              </div>
            </div>
          ) : error ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh" }}>
              <div style={{ textAlign: "center" }}>
                <p style={{ fontFamily: "var(--font-playfair)", fontSize: "15px", color: "#8B1A1A", marginBottom: "8px" }}>{error}</p>
                <button onClick={fetchArticles} style={{ fontFamily: "var(--font-source-serif)", fontSize: "13px", color: "#8B1A1A", textDecoration: "underline" }}>Riprova</button>
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: "720px", margin: "0 auto", padding: "0 24px 60px" }}>

              {/* Category heading */}
              {selectedCategory && (
                <div style={{ padding: "28px 0 0" }}>
                  <h2 style={{
                    fontFamily: "var(--font-source-serif), Georgia, serif",
                    fontSize: "10.5px",
                    letterSpacing: "0.2em",
                    fontVariantCaps: "small-caps",
                    textTransform: "lowercase",
                    color: "#8B1A1A",
                    marginBottom: "14px",
                  }}>
                    {selectedCategory.toLowerCase()}
                  </h2>
                  <div style={{ height: "1px", background: "#1a1a1a" }} />
                  <div style={{ height: "1px", marginTop: "2px", background: "#D8D5CF" }} />
                </div>
              )}

              {/* Featured article */}
              {featured && (
                <div style={{ padding: "22px 0 20px", borderBottom: "1px solid #D8D5CF" }}>
                  <a
                    href={`/article?url=${encodeURIComponent(featured.link)}`}
                    className="group"
                    style={{ display: "block" }}
                  >
                    <h3 style={{
                      fontFamily: "var(--font-playfair), Georgia, serif",
                      fontSize: "clamp(24px, 4vw, 34px)",
                      fontWeight: 700,
                      lineHeight: 1.18,
                      letterSpacing: "-0.01em",
                      color: "#1a1a1a",
                      marginBottom: featured.summary ? "12px" : "10px",
                      transition: "color 150ms",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = "#8B1A1A")}
                    onMouseLeave={(e) => (e.currentTarget.style.color = "#1a1a1a")}
                    >
                      {featured.title}
                    </h3>
                    {featured.summary && (
                      <p style={{
                        fontFamily: "var(--font-source-serif), Georgia, serif",
                        fontSize: "16px",
                        lineHeight: 1.65,
                        color: "#4a4640",
                        marginBottom: "10px",
                        display: "-webkit-box",
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}>
                        {featured.summary}
                      </p>
                    )}
                    <span style={{
                      fontFamily: "var(--font-source-serif)",
                      fontSize: "11px",
                      letterSpacing: "0.08em",
                      fontVariantCaps: "small-caps",
                      textTransform: "lowercase",
                      color: SOURCE_COLOR[featured.source] || "#8B1A1A",
                    }}>
                      {featured.source}
                    </span>
                  </a>
                </div>
              )}

              {/* Article list */}
              {rest.map((article, i) => (
                <div key={i} style={{ borderBottom: "1px solid #E8E5DF" }}>
                  <a
                    href={`/article?url=${encodeURIComponent(article.link)}`}
                    style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "14px 0", cursor: "pointer" }}
                    onMouseEnter={(e) => {
                      const h = e.currentTarget.querySelector("h4");
                      if (h) (h as HTMLElement).style.color = "#8B1A1A";
                    }}
                    onMouseLeave={(e) => {
                      const h = e.currentTarget.querySelector("h4");
                      if (h) (h as HTMLElement).style.color = "#1a1a1a";
                    }}
                  >
                    {/* Index number */}
                    <span style={{
                      fontFamily: "var(--font-source-serif)",
                      fontSize: "11px",
                      color: "#c0bcb4",
                      lineHeight: "1.6",
                      minWidth: "18px",
                      textAlign: "right",
                      paddingTop: "3px",
                      flexShrink: 0,
                    }}>
                      {i + 2}
                    </span>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{
                        fontFamily: "var(--font-playfair), Georgia, serif",
                        fontSize: "17px",
                        fontWeight: 600,
                        lineHeight: 1.3,
                        color: "#1a1a1a",
                        marginBottom: article.summary ? "5px" : "4px",
                        transition: "color 150ms",
                      }}>
                        {article.title}
                      </h4>
                      {article.summary && (
                        <p style={{
                          fontFamily: "var(--font-source-serif), Georgia, serif",
                          fontSize: "13.5px",
                          lineHeight: 1.6,
                          color: "#6a6560",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                          marginBottom: "4px",
                        }}>
                          {article.summary}
                        </p>
                      )}
                      <span style={{
                        fontFamily: "var(--font-source-serif)",
                        fontSize: "10.5px",
                        letterSpacing: "0.07em",
                        fontVariantCaps: "small-caps",
                        textTransform: "lowercase",
                        color: SOURCE_COLOR[article.source] || "#8B1A1A",
                      }}>
                        {article.source}
                      </span>
                    </div>

                    {/* Chevron */}
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#c0bcb4" strokeWidth="1.5" strokeLinecap="round" style={{ flexShrink: 0, marginTop: "4px" }}>
                      <path d="M5 2l5 5-5 5" />
                    </svg>
                  </a>
                </div>
              ))}

              {filtered.length === 0 && !loading && (
                <p style={{ fontFamily: "var(--font-source-serif)", fontSize: "14px", color: "#9e9890", textAlign: "center", padding: "48px 0" }}>
                  Nessun articolo in questa categoria.
                </p>
              )}
            </div>
          )}
        </main>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
