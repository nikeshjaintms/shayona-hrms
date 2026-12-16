const { AppError } = require("./AppError");

function parsePagination(query = {}) {
  const hasLimit = query.limit !== undefined && query.limit !== "";
  const hasOffset = query.offset !== undefined && query.offset !== "";
  const hasPage = query.page !== undefined && query.page !== "";

  if (!hasLimit && !hasOffset && !hasPage) {
    return { limit: null, offset: 0, page: 1 };
  }

  let limit = null;
  if (hasLimit) {
    const num = Number(query.limit);
    if (!Number.isInteger(num) || num <= 0 || num > 500) {
      throw new AppError("limit must be an integer between 1 and 500", 400);
    }
    limit = num;
  } else if (hasPage) {
    limit = 10;
  }

  let page = 1;
  if (hasPage) {
    const num = Number(query.page);
    if (!Number.isInteger(num) || num <= 0) {
      throw new AppError("page must be a positive integer", 400);
    }
    page = num;
  }

  let offset = 0;
  if (hasOffset) {
    const num = Number(query.offset);
    if (!Number.isInteger(num) || num < 0) {
      throw new AppError("offset must be a non-negative integer", 400);
    }
    offset = num;
    if (limit) {
      page = Math.floor(offset / limit) + 1;
    }
  } else if (hasPage && limit) {
    offset = (page - 1) * limit;
  }

  return { limit, offset, page };
}

function buildPaginationMeta(total, { limit = null, page = 1 } = {}) {
  const safeTotal = Number(total || 0);
  const effectiveLimit = limit || Math.max(safeTotal, 1);
  return {
    total: safeTotal,
    page: limit ? page : 1,
    limit: limit || safeTotal,
    totalPages: Math.max(1, Math.ceil(safeTotal / effectiveLimit))
  };
}

module.exports = { parsePagination, buildPaginationMeta };
