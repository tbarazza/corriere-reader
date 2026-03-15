"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

interface ContentBlock {
  type: "text" | "image";
  text?: string;
  src?: string;
  caption?: string;
  credit?: string;
}

interface ArticleData {
  title: string;
  subtitle: string;
  author: string;
  date: string;
  category: string;
  content: ContentBlock[];
  sourceUrl: string;
}

function ArticleReader() {
  const searchParams = useSearchParams();
  const url = searchParams.get("url");
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setError("Nessun URL specificato");
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/article?url=${encodeURIComponent(url)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Errore ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setArticle(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [url]);

  const formatDate = (d: string) => {
    if (!d) return "";
    try {
      const date = new Date(d);
      if (isNaN(date.getTime())) return d;
      return date.toLocaleDateString("it-IT", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return d;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="w-6 h-6 border-[1.5px] border-[#e0e0e0] border-t-[#1a1a1a] rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[13px] text-[#999] tracking-wide">Caricamento...</p>
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <p className="text-[15px] text-[#1a1a1a] font-medium mb-2">Impossibile caricare l&apos;articolo</p>
          <p className="text-[13px] text-[#999] mb-6">{error || "Articolo non trovato"}</p>
          <Link
            href="/"
            className="inline-block text-[13px] text-[#1a1a1a] border-b border-[#1a1a1a] pb-px hover:text-[#666] hover:border-[#666] transition-colors"
          >
            Torna alla homepage
          </Link>
        </div>
      </div>
    );
  }

  // Split content: find first image for hero placement
  const firstImageIdx = article.content.findIndex((b) => b.type === "image");
  const heroImage = firstImageIdx !== -1 ? article.content[firstImageIdx] : null;
  const bodyContent =
    firstImageIdx !== -1
      ? article.content.filter((_, i) => i !== firstImageIdx)
      : article.content;

  return (
    <div className="min-h-screen" style={{ background: "#FAFAF8" }}>
      {/* Minimal top nav */}
      <nav className="sticky top-0 z-50 backdrop-blur-sm" style={{ background: "rgba(250,250,248,0.95)", borderBottom: "1px solid #D8D5CF" }}>
        <div className="max-w-[720px] mx-auto px-5 h-11 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-[12px] tracking-[0.04em] uppercase text-[#666] hover:text-[#1a1a1a] transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M8.5 2.5L4 7l4.5 4.5" />
            </svg>
            myReader
          </Link>
          <a
            href={article.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] tracking-[0.04em] uppercase text-[#999] hover:text-[#1a1a1a] transition-colors"
          >
            Originale ↗
          </a>
        </div>
      </nav>

      <article className="pb-20">
        {/* Article header */}
        <header className="max-w-[620px] mx-auto px-5 pt-10 md:pt-16 pb-0">
          {/* Category */}
          {article.category && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8b1a1a] mb-5">
              {article.category}
            </p>
          )}

          {/* Title */}
          <h1
            className="text-[32px] md:text-[42px] lg:text-[48px] leading-[1.12] tracking-[-0.015em] text-[#1a1a1a] mb-0"
            style={{ fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif", fontWeight: 700 }}
          >
            {article.title}
          </h1>

          {/* Subtitle */}
          {article.subtitle && (
            <p
              className="mt-4 text-[19px] md:text-[22px] leading-[1.45] text-[#555]"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontWeight: 400 }}
            >
              {article.subtitle}
            </p>
          )}

          {/* Byline + date */}
          <div className="mt-6 pt-4 border-t border-[#e0e0e0]">
            {article.author && (
              <p className="text-[14px] text-[#1a1a1a]">
                <span className="font-semibold">Di {article.author}</span>
              </p>
            )}
            {article.date && (
              <p className="text-[13px] text-[#999] mt-1">{formatDate(article.date)}</p>
            )}
          </div>
        </header>

        {/* Hero image */}
        {heroImage && heroImage.src && (
          <figure className="max-w-[620px] mx-auto mt-8 mb-2 px-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroImage.src}
              alt={heroImage.caption || article.title}
              className="w-full max-h-[400px] object-cover rounded"
              onError={(e) => { (e.target as HTMLElement).parentElement!.style.display = "none"; }}
            />
            {(heroImage.caption || heroImage.credit) && (
              <figcaption className="mt-2 flex justify-between items-start gap-4">
                {heroImage.caption && (
                  <span className="text-[13px] leading-[1.5] text-[#666]">
                    {heroImage.caption}
                  </span>
                )}
                {heroImage.credit && (
                  <span className="text-[11px] uppercase tracking-[0.04em] text-[#999] flex-shrink-0">
                    {heroImage.credit}
                  </span>
                )}
              </figcaption>
            )}
          </figure>
        )}

        {/* Article body */}
        <div className="max-w-[620px] mx-auto px-5 mt-8">
          {bodyContent.length > 0 ? (
            bodyContent.map((block, i) => {
              if (block.type === "text") {
                return (
                  <p
                    key={i}
                    className={`text-[18px] leading-[1.82] text-[#333] mb-[1.25em] ${
                      i === 0 && !heroImage
                        ? "first-letter:text-[3.2em] first-letter:font-bold first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:leading-[0.8]"
                        : ""
                    }`}
                    style={{ fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif" }}
                  >
                    {block.text}
                  </p>
                );
              }

              if (block.type === "image" && block.src) {
                return (
                  <figure key={i} className="my-8">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={block.src}
                      alt={block.caption || ""}
                      className="w-full max-h-[360px] object-cover rounded"
                      onError={(e) => { (e.target as HTMLElement).parentElement!.style.display = "none"; }}
                    />
                    {(block.caption || block.credit) && (
                      <figcaption className="mt-2 flex justify-between items-start gap-4">
                        {block.caption && (
                          <span className="text-[13px] leading-[1.5] text-[#666]">
                            {block.caption}
                          </span>
                        )}
                        {block.credit && (
                          <span className="text-[11px] uppercase tracking-[0.04em] text-[#999] flex-shrink-0">
                            {block.credit}
                          </span>
                        )}
                      </figcaption>
                    )}
                  </figure>
                );
              }
              return null;
            })
          ) : (
            <div className="py-16 text-center">
              <p className="text-[15px] text-[#999] mb-4">
                Non è stato possibile estrarre il contenuto dell&apos;articolo.
              </p>
              <a
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] text-[#1a1a1a] border-b border-[#1a1a1a] pb-px"
              >
                Leggi su Corriere.it →
              </a>
            </div>
          )}
        </div>

        {/* Footer rule + back */}
        <footer className="max-w-[620px] mx-auto px-5 mt-16">
          <div className="h-px bg-[#e0e0e0] mb-5" />
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="text-[12px] tracking-[0.04em] uppercase text-[#999] hover:text-[#1a1a1a] transition-colors"
            >
              ← Homepage
            </Link>
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[12px] tracking-[0.04em] uppercase text-[#999] hover:text-[#1a1a1a] transition-colors"
            >
              Fonte originale ↗
            </a>
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function ArticlePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="w-6 h-6 border-[1.5px] border-[#e0e0e0] border-t-[#1a1a1a] rounded-full animate-spin" />
        </div>
      }
    >
      <ArticleReader />
    </Suspense>
  );
}
