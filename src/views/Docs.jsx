import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { docsNavigation } from "@/constants/docsNavigation";

function flattenNavigation(navigation) {
  return navigation.flatMap((section) =>
    section.items.map((item) => ({
      ...item,
      section: section.title,
    }))
  );
}

function getMarkdownPath(pathname) {
  const slug = pathname
    .replace(/^\/docs\/?/, "")
    .replace(/\/+$/, "");

  return `/docs/${slug || "builder/overview"}.md`;
}

function normalizeText(text) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/[#>*`~_[\]()!|-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getExcerpt(content, query, maxLength = 160) {
  const lowerContent = content.toLowerCase();
  const terms = query.toLowerCase().trim().split(/\s+/);

  const matchIndex = Math.min(
    ...terms
      .map((term) => lowerContent.indexOf(term))
      .filter((index) => index >= 0)
  );

  if (!Number.isFinite(matchIndex)) {
    return content.slice(0, maxLength);
  }

  const start = Math.max(0, matchIndex - 45);
  const excerpt = content.slice(start, start + maxLength);

  return `${start > 0 ? "…" : ""}${excerpt}${
    start + maxLength < content.length ? "…" : ""
  }`;
}

export default function Docs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [markdown, setMarkdown] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Documentation search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchIndex, setSearchIndex] = useState([]);
  const [searchLoading, setSearchLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);

  const pages = useMemo(
    () => flattenNavigation(docsNavigation),
    []
  );

  const normalizedPath = pathname.replace(/\/+$/, "");

  const currentIndex = pages.findIndex(
    (page) => page.href.replace(/\/+$/, "") === normalizedPath
  );

  const currentPage = pages[currentIndex];

  const previousPage =
    currentIndex > 0 ? pages[currentIndex - 1] : null;

  const nextPage =
    currentIndex >= 0 && currentIndex < pages.length - 1
      ? pages[currentIndex + 1]
      : null;

  // Build the search index from all documentation Markdown files.
  useEffect(() => {
    const controller = new AbortController();

    async function buildSearchIndex() {
      setSearchLoading(true);

      try {
        const results = await Promise.all(
          pages.map(async (page) => {
            try {
              const response = await fetch(
                getMarkdownPath(page.href),
                { signal: controller.signal }
              );

              if (!response.ok) return null;

              const content = await response.text();

              return {
                ...page,
                content: normalizeText(content),
              };
            } catch (err) {
              if (err.name === "AbortError") throw err;
              return null;
            }
          })
        );

        if (!controller.signal.aborted) {
          setSearchIndex(results.filter(Boolean));
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Failed to index documentation:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }

    buildSearchIndex();

    return () => controller.abort();
  }, [pages]);

  // Search titles and Markdown content.
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return [];

    const terms = query.split(/\s+/);

    return searchIndex
      .map((page) => {
        const title = page.title;
        const titleLower = title.toLowerCase();
        const contentLower = page.content.toLowerCase();

        const matches = terms.every(
          (term) =>
            titleLower.includes(term) ||
            page.section.toLowerCase().includes(term) ||
            contentLower.includes(term)
        );

        if (!matches) return null;

        const titleMatch = terms.every((term) =>
          titleLower.includes(term)
        );

        const sectionMatch = terms.every((term) =>
          page.section.toLowerCase().includes(term)
        );

        return {
          ...page,
          score: titleMatch ? 3 : sectionMatch ? 2 : 1,
          excerpt: getExcerpt(page.content, query),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [searchQuery, searchIndex]);

  function openSearchResult(href) {
    setSearchOpen(false);
    setSearchQuery("");
    navigate(href);
  }

  // Load the current Markdown page.
  useEffect(() => {
    const controller = new AbortController();

    async function loadMarkdown() {
      setLoading(true);
      setError("");
      setMarkdown("");

      try {
        const response = await fetch(getMarkdownPath(pathname), {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Documentation page not found (${response.status}).`
          );
        }

        const content = await response.text();
        setMarkdown(content);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            err.message || "Failed to load documentation."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadMarkdown();

    return () => controller.abort();
  }, [pathname]);

  return (
    <div className="h-full overflow-x-hidden bg-[#020617] text-white">
      <div className="mx-auto flex h-full max-w-[1800px]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 flex-col overflow-y-auto border-r border-[#475569]/40 bg-[#020617] px-2 py-6 md:flex">
          <Link
            to="/docs/builder/overview"
            className="mb-8 flex items-center gap-3 rounded-lg px-3 py-2"
          >
            <img
              src="/brands/infinitely/logo.svg"
              alt="Infinitely Studio"
              className="h-9 w-9 shrink-0 object-contain"
            />

            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">
                Infinitely Studio
              </span>
              <span className="mt-1 block text-xs text-[#e5e7eb]/60">
                Documentation
              </span>
            </span>
          </Link>

          <nav
            aria-label="Documentation navigation"
            className="space-y-7"
          >
            {docsNavigation.map((section) => (
              <div key={section.title}>
                <h2 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-[#e5e7eb]/50">
                  {section.title}
                </h2>

                <ul className="space-y-1">
                  {section.items.map((item) => {
                    const active =
                      normalizedPath === item.href.replace(/\/+$/, "");

                    return (
                      <li key={item.href}>
                        <Link
                          to={item.href}
                          aria-current={active ? "page" : undefined}
                          className={[
                            "block rounded-lg border-l-2 px-3 py-2 text-[13px] transition-colors",
                            active
                              ? "border-[#2563eb] bg-[#2563eb]/10 font-medium text-white"
                              : "border-transparent text-[#e5e7eb]/70 hover:bg-[#0f172a] hover:text-white",
                          ].join(" ")}
                        >
                          {item.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="mt-auto pt-8">
            <div className="rounded-xl border border-[#475569]/40 bg-[#0f172a] p-4">
              <p className="text-sm font-medium text-white">
                Infinitely Studio
              </p>

              <p className="mt-1 text-xs leading-5 text-[#e5e7eb]/60">
                Build and edit websites with speed, privacy, and creative control.
              </p>

              <a
                href="https://infinitely.pages.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#60a5fa] transition-colors hover:text-[#93c5fd]"
              >
                Visit website <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </aside>

        {/* Mobile Header and Navigation */}
        <header className="fixed inset-x-0 top-0 z-20 border-b border-[#475569]/40 bg-[#020617]/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-3">
            <Link
              to="/docs/builder/overview"
              className="flex shrink-0 items-center gap-2"
            >
              <img
                src="/brands/infinitely/logo.svg"
                alt="Infinitely Studio"
                className="h-8 w-8 object-contain"
              />

              <span className="text-sm font-semibold">
                Infinitely Studio
              </span>
            </Link>

            <label className="min-w-0 flex-1">
              <span className="sr-only">
                Navigate documentation
              </span>

              <select
                value={currentPage?.href ?? ""}
                onChange={(event) => navigate(event.target.value)}
                className="w-full min-w-0 rounded-lg border border-[#475569]/50 bg-[#0f172a] px-2 py-2 text-xs text-[#e5e7eb] outline-none focus:border-[#2563eb]"
              >
                {docsNavigation.map((section) => (
                  <optgroup key={section.title} label={section.title}>
                    {section.items.map((item) => (
                      <option key={item.href} value={item.href}>
                        {item.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
        </header>

        {/* Documentation Content */}
        <main className="max-h-full h-full hideScrollBar min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-12 pt-24 sm:px-8 md:px-10 md:pt-12 lg:px-16">
          <div className="mx-auto w-full max-w-4xl">
            {/* Documentation Search */}
            <div className="relative z-10 mb-8">
              <div
                className={[
                  "flex items-center gap-3 rounded-xl border bg-[#0f172a] px-4 transition-colors",
                  searchOpen
                    ? "border-[#2563eb]"
                    : "border-[#475569]/50 hover:border-[#475569]",
                ].join(" ")}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-5 w-5 shrink-0 text-[#e5e7eb]/50"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m16 16 4 4" />
                </svg>

                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setSearchOpen(false);
                      setSearchQuery("");
                    }

                    if (event.key === "Enter" && searchResults[0]) {
                      event.preventDefault();
                      openSearchResult(searchResults[0].href);
                    }

                    if (event.key === "ArrowDown" && searchResults[0]) {
                      event.preventDefault();
                      document
                        .getElementById(
                          `docs-search-result-0`
                        )
                        ?.focus();
                    }
                  }}
                  placeholder="Search documentation..."
                  aria-label="Search documentation"
                  aria-expanded={searchOpen && !!searchQuery.trim()}
                  autoComplete="off"
                  className="h-12 w-full min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-[#e5e7eb]/40"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchOpen(true);
                    }}
                    aria-label="Clear search"
                    className="shrink-0 rounded-md px-2 py-1 text-xs text-[#e5e7eb]/50 hover:bg-[#1e293b] hover:text-white"
                  >
                    Clear
                  </button>
                )}

                <kbd className="hidden shrink-0 rounded border border-[#475569]/50 px-2 py-1 text-xs text-[#e5e7eb]/50 sm:inline">
                  ESC
                </kbd>
              </div>

              {searchOpen && searchQuery.trim() && (
                <div className="absolute inset-x-0 top-full mt-2 max-h-96 overflow-y-auto rounded-xl border border-[#475569]/50 bg-[#0f172a] p-2 shadow-2xl">
                  {searchLoading ? (
                    <p className="px-3 py-5 text-sm text-[#e5e7eb]/60">
                      Indexing documentation...
                    </p>
                  ) : searchResults.length > 0 ? (
                    <>
                      <p className="px-3 py-2 text-xs text-[#e5e7eb]/40">
                        {searchResults.length} matching{" "}
                        {searchResults.length === 1 ? "page" : "pages"}
                      </p>

                      {searchResults.map((result, index) => (
                        <Link
                          id={`docs-search-result-${index}`}
                          key={result.href}
                          to={result.href}
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                          }}
                          className="block rounded-lg px-3 py-3 outline-none transition-colors hover:bg-[#1e293b] focus:bg-[#1e293b]"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-white">
                              {result.title}
                            </span>

                            <span className="rounded bg-[#2563eb]/15 px-2 py-0.5 text-[10px] text-[#93c5fd]">
                              {result.section}
                            </span>
                          </div>

                          <p className="mt-1 text-xs leading-5 text-[#e5e7eb]/60">
                            {result.excerpt}
                          </p>

                          <p className="mt-2 truncate text-[11px] text-[#60a5fa]/80">
                            {result.href}
                          </p>
                        </Link>
                      ))}
                    </>
                  ) : (
                    <p className="px-3 py-5 text-sm text-[#e5e7eb]/60">
                      {searchIndex.length === 0
                        ? "No documentation pages could be indexed."
                        : `No results found for "${searchQuery}".`}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Breadcrumb */}
            {currentPage && (
              <div className="mb-8 flex flex-wrap items-center gap-2 text-xs text-[#e5e7eb]/50">
                <Link
                  to="/docs/builder/overview"
                  className="transition-colors hover:text-[#60a5fa]"
                >
                  Docs
                </Link>

                <span aria-hidden="true">/</span>
                <span>{currentPage.section}</span>
                <span aria-hidden="true">/</span>

                <span className="text-[#e5e7eb]">
                  {currentPage.title}
                </span>
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div
                role="status"
                className="flex min-h-64 flex-col items-center justify-center gap-4 text-sm text-[#e5e7eb]/60"
              >
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#475569] border-t-[#2563eb]" />
                Loading documentation...
              </div>
            )}

            {/* Error State */}
            {!loading && error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/5 p-6"
              >
                <h1 className="text-xl font-semibold text-red-300">
                  Unable to load documentation
                </h1>

                <p className="mt-3 text-sm leading-6 text-[#e5e7eb]/80">
                  {error}
                </p>

                <p className="mt-2 text-sm leading-6 text-[#e5e7eb]/60">
                  Check that the Markdown file exists inside{" "}
                  <code className="rounded bg-[#0f172a] px-1.5 py-0.5 text-[#93c5fd]">
                    public/docs/
                  </code>{" "}
                  and matches the current URL.
                </p>

                <button
                  type="button"
                  onClick={() => navigate(0)}
                  className="mt-5 rounded-lg bg-[#2563eb] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500"
                >
                  Try again
                </button>
              </div>
            )}

            {/* Markdown Content */}
            {!loading && !error && (
              <article
                className="
                  docs-markdown min-w-0 break-words text-[15px] leading-7 text-[#e5e7eb]
                  [&>*:first-child]:mt-0
                  [&_h1]:mb-6 [&_h1]:mt-0 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:leading-tight [&_h1]:tracking-tight [&_h1]:text-white
                  [&_h2]:mb-4 [&_h2]:mt-12 [&_h2]:border-b [&_h2]:border-[#475569]/40 [&_h2]:pb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:text-white
                  [&_h3]:mb-3 [&_h3]:mt-8 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-white
                  [&_h4]:mb-2 [&_h4]:mt-6 [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-white
                  [&_p]:my-5
                  [&_a]:text-[#60a5fa] [&_a]:underline [&_a]:decoration-[#60a5fa]/30 [&_a]:underline-offset-4 [&_a:hover]:text-[#93c5fd]
                  [&_ul]:my-5 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6
                  [&_ol]:my-5 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6
                  [&_li]:pl-1
                  [&_li>ul]:my-2 [&_li>ol]:my-2
                  [&_blockquote]:my-6 [&_blockquote]:border-l-4 [&_blockquote]:border-[#2563eb] [&_blockquote]:bg-[#0f172a] [&_blockquote]:px-5 [&_blockquote]:py-1 [&_blockquote]:text-[#e5e7eb]/80
                  [&_blockquote>p]:my-3
                  [&_code]:rounded [&_code]:border [&_code]:border-[#475569]/40 [&_code]:bg-[#0f172a] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:text-[#93c5fd]
                  [&_pre]:my-6 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-[#475569]/40 [&_pre]:bg-[#0b1220] [&_pre]:p-4 [&_pre]:leading-6
                  [&_pre_code]:border-0 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[#e5e7eb] [&_pre_code]:text-[13px]
                  [&_table]:my-6 [&_table]:w-full [&_table]:border-collapse [&_table]:text-left [&_table]:text-sm
                  [&_th]:border [&_th]:border-[#475569]/40 [&_th]:bg-[#0f172a] [&_th]:px-4 [&_th]:py-3 [&_th]:font-semibold [&_th]:text-white
                  [&_td]:border [&_td]:border-[#475569]/40 [&_td]:px-4 [&_td]:py-3 [&_td]:align-top
                  [&_hr]:my-8 [&_hr]:border-[#475569]/40
                  [&_img]:mx-auto [&_img]:my-6 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg
                  [&_input[type=checkbox]]:mr-2 [&_input[type=checkbox]]:accent-[#2563eb]
                "
              >
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a({ href = "", children, ...props }) {
                      const isExternal = /^https?:\/\//i.test(href);

                      return (
                        <a
                          href={href}
                          {...(isExternal
                            ? {
                                target: "_blank",
                                rel: "noopener noreferrer",
                              }
                            : {})}
                          {...props}
                        >
                          {children}
                        </a>
                      );
                    },
                  }}
                >
                  {markdown}
                </ReactMarkdown>
              </article>
            )}

            {/* Previous / Next Navigation */}
            {!loading && !error && (
              <footer className="mt-14 grid grid-cols-1 gap-4 border-t border-[#475569]/40 pt-6 sm:grid-cols-2">
                {previousPage ? (
                  <Link
                    to={previousPage.href}
                    className="group flex min-w-0 flex-col items-start rounded-xl border border-[#475569]/40 bg-[#0f172a]/50 p-4 transition-colors hover:border-[#2563eb]/70 hover:bg-[#0f172a]"
                  >
                    <span className="text-xs text-[#e5e7eb]/50">
                      ← Previous
                    </span>

                    <span className="mt-2 break-words text-sm font-medium text-[#e5e7eb] transition-colors group-hover:text-[#60a5fa]">
                      {previousPage.title}
                    </span>
                  </Link>
                ) : (
                  <div />
                )}

                {nextPage && (
                  <Link
                    to={nextPage.href}
                    className="group flex min-w-0 flex-col items-end rounded-xl border border-[#475569]/40 bg-[#0f172a]/50 p-4 text-right transition-colors hover:border-[#2563eb]/70 hover:bg-[#0f172a]"
                  >
                    <span className="text-xs text-[#e5e7eb]/50">
                      Next →
                    </span>

                    <span className="mt-2 break-words text-sm font-medium text-[#e5e7eb] transition-colors group-hover:text-[#60a5fa]">
                      {nextPage.title}
                    </span>
                  </Link>
                )}
              </footer>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
