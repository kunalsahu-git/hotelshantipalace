import { useState, useMemo, useEffect, useRef } from 'react';

export const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

/**
 * Pagination over an in-memory list. The page is clamped to the last page when the list shrinks
 * (e.g. while polling), and goes back to page 1 only when `resetKey` changes (pass the active filters).
 */
export function usePagination<T>(items: T[], defaultPageSize: PageSize = 25, resetKey?: unknown) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState<PageSize>(defaultPageSize);

  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    setPage(1);
  }, [resetKey]);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const paginatedItems = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize]
  );

  const setPageSize = (size: PageSize) => {
    setPageSizeState(size);
    setPage(1);
  };

  return {
    page: safePage,
    setPage,
    pageSize,
    setPageSize,
    paginatedItems,
    totalItems,
    totalPages,
    // Only show pagination UI when total exceeds the minimum page size
    showPagination: totalItems > 25,
  };
}
