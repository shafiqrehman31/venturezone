export interface PaginationResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startItem: number;
  endItem: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export type PageToken = number | 'ellipsis-left' | 'ellipsis-right';

export function paginateItems<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: number
): PaginationResult<T> {
  const safePageSize =
    Number.isFinite(pageSize) && pageSize >= 1 ? Math.floor(pageSize) : 10;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const rawPage =
    Number.isFinite(requestedPage) && requestedPage >= 1
      ? Math.floor(requestedPage)
      : 1;
  const page = Math.min(rawPage, totalPages);

  if (totalItems === 0) {
    return {
      items: [],
      page: 1,
      pageSize: safePageSize,
      totalItems: 0,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
      hasPrev: false,
      hasNext: false,
    };
  }

  const startIndex = (page - 1) * safePageSize;
  const endIndex = Math.min(startIndex + safePageSize, totalItems);

  return {
    items: items.slice(startIndex, endIndex),
    page,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startItem: startIndex + 1,
    endItem: endIndex,
    hasPrev: page > 1,
    hasNext: page < totalPages,
  };
}

export function getPageNumbers(
  currentPage: number,
  totalPages: number,
  maxVisible = 5
): PageToken[] {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), safeTotal);
  const safeMax = Math.max(5, Math.floor(maxVisible));

  if (safeTotal <= safeMax) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1);
  }

  const sideCount = Math.floor((safeMax - 3) / 2);
  let windowStart = Math.max(2, safeCurrent - sideCount);
  let windowEnd = Math.min(safeTotal - 1, safeCurrent + sideCount);

  const desiredWindowSize = safeMax - 2;
  if (windowEnd - windowStart + 1 < desiredWindowSize) {
    if (windowStart === 2) {
      windowEnd = Math.min(safeTotal - 1, windowStart + desiredWindowSize - 1);
    } else if (windowEnd === safeTotal - 1) {
      windowStart = Math.max(2, windowEnd - desiredWindowSize + 1);
    }
  }

  const tokens: PageToken[] = [1];

  if (windowStart > 3) {
    tokens.push('ellipsis-left');
  } else if (windowStart === 3) {
    tokens.push(2);
  }

  for (let p = windowStart; p <= windowEnd; p += 1) {
    tokens.push(p);
  }

  if (windowEnd < safeTotal - 2) {
    tokens.push('ellipsis-right');
  } else if (windowEnd === safeTotal - 2) {
    tokens.push(safeTotal - 1);
  }

  tokens.push(safeTotal);
  return tokens;
}
