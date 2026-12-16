const { getPool } = require("../config/db");

function toCamelCase(str) {
  return String(str).replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

function assertSafeIdentifier(name, label) {
  if (!/^[a-zA-Z0-9_]+$/.test(String(name || ""))) {
    throw new Error(`Invalid SQL ${label}: ${name}`);
  }
  return `\`${name}\``;
}

function parsePositiveIds(ids = []) {
  if (!Array.isArray(ids)) return [];
  return [
    ...new Set(
      ids.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v > 0)
    )
  ];
}

class BaseModel {
  constructor({
    tableName,
    fields = [],
    primaryKey = "id",
    booleanFields = [],
    jsonFields = [],
    defaultEmptyFields = []
  }) {
    this.tableName = tableName;
    this.tableSql = assertSafeIdentifier(tableName, "table name");
    this.primaryKey = primaryKey;
    this.primaryKeySql = assertSafeIdentifier(primaryKey, "primary key");
    this.fields = fields;
    this.booleanSet = new Set(booleanFields);
    this.jsonSet = new Set(jsonFields);
    this.emptyAsStringSet = new Set(defaultEmptyFields);

    // Whitelist primaryKey + declared fields to block unvalidated identifiers
    this.allowedColumns = new Set([primaryKey, ...fields]);
    this.columnLookup = new Map();
    for (const col of this.allowedColumns) {
      assertSafeIdentifier(col, "column name");
      this.columnLookup.set(col, col);
      this.columnLookup.set(toCamelCase(col), col);
    }
  }

  // Return active transaction connection when provided, otherwise the pool
  getRunner(conn) {
    return conn || getPool();
  }

  // Resolve camelCase or snake_case column name against the model whitelist
  resolveColumn(name) {
    const col = this.columnLookup.get(name);
    if (!col) {
      throw new Error(
        `Column "${name}" is not allowed on table "${this.tableName}"`
      );
    }
    return col;
  }

  // Wrap a whitelisted column name in backticks for safe SQL interpolation
  escapeCol(name) {
    return `\`${this.resolveColumn(name)}\``;
  }

  // Safely parse JSON array columns into JavaScript arrays
  parseJsonValue(val) {
    if (Array.isArray(val)) return val;
    if (typeof val !== "string" || !val.trim()) return [];
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  // Convert a MySQL snake_case row into a normalized camelCase object
  toModelObject(row) {
    if (!row) return null;
    const obj = {};

    for (const [col, val] of Object.entries(row)) {
      const camelKey = toCamelCase(col);
      if (col === this.primaryKey) {
        obj[camelKey] = String(val);
      } else if (this.booleanSet.has(col)) {
        obj[camelKey] = Boolean(val);
      } else if (this.jsonSet.has(col)) {
        obj[camelKey] = this.parseJsonValue(val);
      } else if (val === null || val === undefined) {
        obj[camelKey] = this.emptyAsStringSet.has(col) ? "" : null;
      } else {
        obj[camelKey] = val;
      }
    }

    for (const col of this.emptyAsStringSet) {
      const camelKey = toCamelCase(col);
      obj[camelKey] =
        obj[camelKey] === null || obj[camelKey] === undefined
          ? ""
          : String(obj[camelKey]);
    }

    return obj;
  }

  // Filter payload strictly to declared writable fields and encode MySQL values
  extractWritableColumns(data = {}) {
    const columns = [];
    const values = [];

    for (const col of this.fields) {
      const camelKey = toCamelCase(col);
      let rawVal;
      if (Object.prototype.hasOwnProperty.call(data, col)) {
        rawVal = data[col];
      } else if (Object.prototype.hasOwnProperty.call(data, camelKey)) {
        rawVal = data[camelKey];
      } else {
        continue;
      }
      if (rawVal === undefined) continue;

      if (this.booleanSet.has(col)) {
        values.push(rawVal ? 1 : 0);
      } else if (this.jsonSet.has(col)) {
        values.push(JSON.stringify(Array.isArray(rawVal) ? rawVal : []));
      } else {
        values.push(rawVal);
      }
      columns.push(col);
    }

    return { columns, values };
  }

  // Build parameterized WHERE SQL and bindings from filter and search options
  buildWhereClause(where = {}, search = null) {
    const clauses = [];
    const params = [];

    for (const [key, val] of Object.entries(where || {})) {
      if (val === undefined) continue;
      const colSql = this.escapeCol(key);

      if (val === null) {
        clauses.push(`${colSql} IS NULL`);
      } else if (Array.isArray(val)) {
        if (val.length === 0) {
          clauses.push("1 = 0");
        } else {
          const placeholders = val.map(() => "?").join(", ");
          clauses.push(`${colSql} IN (${placeholders})`);
          params.push(...val);
        }
      } else if (typeof val === "object" && !(val instanceof Date)) {
        if (val.gte !== undefined) {
          clauses.push(`${colSql} >= ?`);
          params.push(val.gte);
        }
        if (val.lte !== undefined) {
          clauses.push(`${colSql} <= ?`);
          params.push(val.lte);
        }
        if (val.ne !== undefined) {
          clauses.push(`${colSql} <> ?`);
          params.push(val.ne);
        }
        if (val.notNull) {
          clauses.push(`${colSql} IS NOT NULL`);
        }
        if (val.lowerEq !== undefined) {
          clauses.push(`LOWER(${colSql}) = LOWER(?)`);
          params.push(val.lowerEq);
        }
      } else {
        clauses.push(`${colSql} = ?`);
        params.push(val);
      }
    }

    const searchTerm = String(search?.term || "")
      .trim()
      .toLowerCase();
    const searchCols = Array.isArray(search?.columns) ? search.columns : [];
    if (searchTerm && searchCols.length > 0) {
      const like = `%${searchTerm}%`;
      const orParts = searchCols.map((col) => {
        params.push(like);
        return `LOWER(${this.escapeCol(col)}) LIKE ?`;
      });
      clauses.push(`(${orParts.join(" OR ")})`);
    }

    return {
      sql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
      params
    };
  }

  // Build a whitelisted ORDER BY clause
  buildOrderClause(orderBy) {
    if (!orderBy) return "";
    const parts = String(orderBy).trim().split(/\s+/);
    const colSql = this.escapeCol(parts[0]);
    const dir =
      String(parts[1] || "ASC").toUpperCase() === "DESC" ? "DESC" : "ASC";
    return `ORDER BY ${colSql} ${dir}`;
  }

  // Fetch rows matching optional filters, search, sorting, column exclusions, and pagination
  async findAll(options = {}, conn = null) {
    const { where, search, orderBy, limit, offset, excludeFields } = options;
    const whereObj = this.buildWhereClause(where, search);
    const orderSql = this.buildOrderClause(orderBy);

    let selectSql = "*";
    if (Array.isArray(excludeFields) && excludeFields.length > 0) {
      const excludedCols = new Set(
        excludeFields.map((field) => this.resolveColumn(field))
      );
      selectSql = [this.primaryKey, ...this.fields]
        .filter((col) => !excludedCols.has(col))
        .map((col) => this.escapeCol(col))
        .join(", ");
    }

    const params = [...whereObj.params];
    let limitSql = "";
    if (Number.isInteger(Number(limit)) && Number(limit) > 0) {
      limitSql = "LIMIT ?";
      params.push(Number(limit));
      if (Number.isInteger(Number(offset)) && Number(offset) >= 0) {
        limitSql += " OFFSET ?";
        params.push(Number(offset));
      }
    }

    const sql = `SELECT ${selectSql} FROM ${this.tableSql} ${whereObj.sql} ${orderSql} ${limitSql}`;
    const [rows] = await this.getRunner(conn).query(sql, params);
    return rows.map((row) => this.toModelObject(row));
  }

  // Fetch a single row by primary key
  async findById(id, conn = null) {
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) return null;

    const [rows] = await this.getRunner(conn).query(
      `SELECT * FROM ${this.tableSql} WHERE ${this.primaryKeySql} = ? LIMIT 1`,
      [numId]
    );
    return this.toModelObject(rows[0]);
  }

  // Fetch rows matching an array of positive primary key IDs
  async findByIds(ids = [], conn = null) {
    const numericIds = parsePositiveIds(ids);
    if (numericIds.length === 0) return [];

    const placeholders = numericIds.map(() => "?").join(", ");
    const [rows] = await this.getRunner(conn).query(
      `SELECT * FROM ${this.tableSql} WHERE ${this.primaryKeySql} IN (${placeholders})`,
      numericIds
    );
    return rows.map((row) => this.toModelObject(row));
  }

  // Fetch the first row matching a single whitelisted column value
  async findByField(field, value, conn = null) {
    return this.findOne({ [field]: value }, conn);
  }

  // Fetch the first row matching a structured filter object
  async findOne(where = {}, conn = null) {
    const whereObj = this.buildWhereClause(where);
    const [rows] = await this.getRunner(conn).query(
      `SELECT * FROM ${this.tableSql} ${whereObj.sql} LIMIT 1`,
      whereObj.params
    );
    return this.toModelObject(rows[0]);
  }

  // Check whether at least one row matches an ID or filter object
  async exists(whereOrId, conn = null) {
    if (typeof whereOrId === "number" || typeof whereOrId === "string") {
      const numId = Number(whereOrId);
      if (!Number.isInteger(numId) || numId <= 0) return false;
      const [rows] = await this.getRunner(conn).query(
        `SELECT 1 FROM ${this.tableSql} WHERE ${this.primaryKeySql} = ? LIMIT 1`,
        [numId]
      );
      return rows.length > 0;
    }

    const whereObj = this.buildWhereClause(whereOrId);
    const [rows] = await this.getRunner(conn).query(
      `SELECT 1 FROM ${this.tableSql} ${whereObj.sql} LIMIT 1`,
      whereObj.params
    );
    return rows.length > 0;
  }

  // Insert a row using whitelisted fields and return the stored record
  async create(data, conn = null) {
    const { columns, values } = this.extractWritableColumns(data);
    if (columns.length === 0) {
      throw new Error(
        `No valid fields provided to insert into ${this.tableName}`
      );
    }

    const colsSql = columns.map((c) => `\`${c}\``).join(", ");
    const placeholders = columns.map(() => "?").join(", ");
    const [result] = await this.getRunner(conn).query(
      `INSERT INTO ${this.tableSql} (${colsSql}) VALUES (${placeholders})`,
      values
    );
    return this.findById(result.insertId, conn);
  }

  // Update a row by primary key using whitelisted fields and return the updated record
  async update(id, data, conn = null) {
    const numId = Number(id);
    const { columns, values } = this.extractWritableColumns(data);
    if (columns.length === 0) {
      return this.findById(numId, conn);
    }

    const setSql = columns.map((c) => `\`${c}\` = ?`).join(", ");
    await this.getRunner(conn).query(
      `UPDATE ${this.tableSql} SET ${setSql} WHERE ${this.primaryKeySql} = ?`,
      [...values, numId]
    );
    return this.findById(numId, conn);
  }

  // Bulk update whitelisted fields on rows matching a non-empty filter
  async updateMany(where = {}, data = {}, conn = null) {
    const whereObj = this.buildWhereClause(where);
    if (!whereObj.sql) {
      throw new Error(
        `Refusing updateMany without a WHERE filter on ${this.tableName}`
      );
    }
    const { columns, values } = this.extractWritableColumns(data);
    if (columns.length === 0) return 0;

    const setSql = columns.map((c) => `\`${c}\` = ?`).join(", ");
    const [result] = await this.getRunner(conn).query(
      `UPDATE ${this.tableSql} SET ${setSql} ${whereObj.sql}`,
      [...values, ...whereObj.params]
    );
    return result.affectedRows || 0;
  }

  // Delete a single row by primary key and return the deleted record
  async remove(id, conn = null) {
    const existing = await this.findById(id, conn);
    if (!existing) return null;

    await this.getRunner(conn).query(
      `DELETE FROM ${this.tableSql} WHERE ${this.primaryKeySql} = ?`,
      [Number(id)]
    );
    return existing;
  }

  // Delete multiple rows matching an array of positive primary keys
  async removeMany(ids = [], conn = null) {
    const numericIds = parsePositiveIds(ids);
    if (numericIds.length === 0) return 0;

    const placeholders = numericIds.map(() => "?").join(", ");
    const [result] = await this.getRunner(conn).query(
      `DELETE FROM ${this.tableSql} WHERE ${this.primaryKeySql} IN (${placeholders})`,
      numericIds
    );
    return result.affectedRows || 0;
  }

  // Count rows matching an optional filter object and search criteria
  async count(where = {}, conn = null, search = null) {
    const whereObj = this.buildWhereClause(where, search);
    const [rows] = await this.getRunner(conn).query(
      `SELECT COUNT(*) AS cnt FROM ${this.tableSql} ${whereObj.sql}`,
      whereObj.params
    );
    return Number(rows[0]?.cnt || 0);
  }

  // Count rows grouped by one whitelisted column, returning a { [key]: count } map
  async countGroupedBy(field, where = {}, conn = null) {
    const colSql = this.escapeCol(field);
    const whereObj = this.buildWhereClause(where);
    const [rows] = await this.getRunner(conn).query(
      `SELECT ${colSql} AS group_key, COUNT(*) AS cnt FROM ${this.tableSql} ${whereObj.sql} GROUP BY ${colSql}`,
      whereObj.params
    );
    const counts = {};
    for (const row of rows) {
      if (row.group_key !== null && row.group_key !== undefined) {
        counts[String(row.group_key)] = Number(row.cnt || 0);
      }
    }
    return counts;
  }
}

module.exports = BaseModel;
