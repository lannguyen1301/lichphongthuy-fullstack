"use client";

import { useMemo, useState } from "react";
import NextLink from "next/link";
import ProtectedArtwork from "@/components/media/ProtectedArtwork.jsx";

const PAGE_SIZE = 18;
const MONTHS = Array.from({ length: 12 }, (_, idx) => idx + 1);

function normalizeSearchText(raw) {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim();
}

function buildPaginationWindow(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push("ellipsis-left");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push("ellipsis-right");
  pages.push(totalPages);
  return pages;
}

export default function DanhNhanCatalogClient({ figures = [] }) {
  const [query, setQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(0);
  const [page, setPage] = useState(1);

  const normalizedQuery = useMemo(() => normalizeSearchText(query), [query]);

  const filteredFigures = useMemo(() => {
    return figures.filter((fig) => {
      if (selectedMonth > 0 && (!Array.isArray(fig.months) || !fig.months.includes(selectedMonth))) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = normalizeSearchText(
        `${fig.ten} ${fig.danhHieu || ""} ${fig.lifespanLabel || ""} ${fig.moTa || ""} ${fig.nguonText || ""}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [figures, selectedMonth, normalizedQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredFigures.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const visibleFigures = filteredFigures.slice(startIndex, startIndex + PAGE_SIZE);
  const pageButtons = useMemo(
    () => buildPaginationWindow(safePage, totalPages),
    [safePage, totalPages]
  );

  const handleQueryChange = (e) => {
    setQuery(e.target.value);
    setPage(1);
  };

  const handleMonthSelect = (monthNum) => {
    setSelectedMonth(monthNum);
    setPage(1);
  };

  const handleReset = () => {
    setQuery("");
    setSelectedMonth(0);
    setPage(1);
  };

  return (
    <div className="seo-figure-browser">
      <div className="seo-figure-toolbar" role="search" aria-label="Tìm kiếm và lọc danh nhân">
        <div className="seo-figure-toolbar__search-row">
          <input
            type="search"
            value={query}
            onChange={handleQueryChange}
            placeholder="Tìm theo tên danh nhân, niên đại, từ khóa tiểu sử..."
            aria-label="Tìm kiếm danh nhân lịch sử"
            className="seo-figure-toolbar__input"
          />
          <div className="seo-figure-toolbar__summary">
            <span>
              Hiển thị{" "}
              <strong>
                {filteredFigures.length === 0
                  ? 0
                  : `${startIndex + 1}–${Math.min(startIndex + PAGE_SIZE, filteredFigures.length)}`}
              </strong>{" "}
              / {filteredFigures.length} hồ sơ
            </span>
            {query || selectedMonth > 0 ? (
              <button
                type="button"
                className="seo-figure-toolbar__reset"
                onClick={handleReset}
              >
                Xóa lọc
              </button>
            ) : null}
          </div>
        </div>

        <div className="seo-figure-toolbar__months" role="group" aria-label="Lọc theo tháng kỷ niệm">
          <button
            type="button"
            className={`seo-figure-toolbar__pill${selectedMonth === 0 ? " is-active" : ""}`}
            aria-pressed={selectedMonth === 0}
            onClick={() => handleMonthSelect(0)}
          >
            Tất cả
          </button>
          {MONTHS.map((m) => (
            <button
              key={m}
              type="button"
              className={`seo-figure-toolbar__pill${selectedMonth === m ? " is-active" : ""}`}
              aria-pressed={selectedMonth === m}
              onClick={() => handleMonthSelect(m)}
            >
              Tháng {m}
            </button>
          ))}
        </div>
      </div>

      {visibleFigures.length === 0 ? (
        <div className="seo-figure-empty">
          <p>Không tìm thấy hồ sơ danh nhân phù hợp với bộ lọc hiện tại.</p>
          <button type="button" className="seo-figure-chip" onClick={handleReset}>
            Xem toàn bộ {figures.length} danh nhân
          </button>
        </div>
      ) : (
        <div className="seo-figure-grid">
          {visibleFigures.map((fig, index) => (
            <NextLink
              key={fig.slug}
              href={`/danh-nhan/${fig.slug}`}
              className="seo-figure-card"
            >
              <div className="seo-figure-card__media">
                <ProtectedArtwork
                  mode="shield"
                  src={fig.coverUrl}
                  alt={`Tranh thủy mặc tư liệu ${fig.ten}`}
                  aspectRatio="16 / 9"
                  width={1280}
                  height={720}
                  priority={safePage === 1 && index < 3}
                  className="seo-figure-card__artwork"
                />
              </div>

              <div className="seo-figure-card__body">
                {fig.lifespanLabel ? (
                  <span className="seo-figure-card__lifespan">{fig.lifespanLabel}</span>
                ) : (
                  <span className="seo-figure-card__lifespan">Nhân vật lịch sử Việt Nam</span>
                )}

                <h3 className="seo-figure-card__title">{fig.ten}</h3>

                {fig.danhHieu ? (
                  <p className="seo-figure-card__role">{fig.danhHieu}</p>
                ) : null}

                {fig.moTa ? <p className="seo-figure-card__desc">{fig.moTa}</p> : null}

                <div className="seo-figure-card__footer">
                  {fig.nguonText ? (
                    <span className="seo-figure-card__source">Nguồn: {fig.nguonText}</span>
                  ) : (
                    <span className="seo-figure-card__source">Tư liệu lịch sử đối chiếu</span>
                  )}
                  <span className="seo-figure-card__cta">Xem tiểu sử →</span>
                </div>
              </div>
            </NextLink>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <nav className="seo-figure-pagination" aria-label="Phân trang danh sách danh nhân">
          <button
            type="button"
            className="seo-figure-pagination__btn"
            disabled={safePage <= 1}
            onClick={() => setPage(Math.max(1, safePage - 1))}
          >
            ← Trước
          </button>

          <div className="seo-figure-pagination__pages">
            {pageButtons.map((item) =>
              typeof item === "string" ? (
                <span key={item} className="seo-figure-pagination__ellipsis" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`seo-figure-pagination__btn${item === safePage ? " is-active" : ""}`}
                  aria-current={item === safePage ? "page" : undefined}
                  onClick={() => setPage(item)}
                >
                  {item}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            className="seo-figure-pagination__btn"
            disabled={safePage >= totalPages}
            onClick={() => setPage(Math.min(totalPages, safePage + 1))}
          >
            Sau →
          </button>
        </nav>
      ) : null}
    </div>
  );
}
