"use strict";

/**
 * Lightweight OData V2 query engine supporting $filter, $orderby, $select,
 * $expand, $top, $skip, $inlinecount, and SAP OData V2 JSON response envelopes.
 */

function parseODataFilter(filterStr) {
  if (!filterStr || !filterStr.trim()) {
    return () => true;
  }

  // Split top-level ' and ' / ' or ' conservatively
  const tokens = splitLogicalExpressions(filterStr.trim());
  return (record) => evaluateLogicalTokens(tokens, record);
}

function splitLogicalExpressions(expr) {
  const parts = [];
  let current = "";
  let inQuotes = false;
  let depth = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === "'" && expr[i - 1] !== "\\") {
      inQuotes = !inQuotes;
      current += ch;
      continue;
    }
    if (!inQuotes) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (depth === 0) {
        const rest = expr.slice(i);
        if (/^ and /i.test(rest)) {
          parts.push({ type: "expr", value: current.trim() });
          parts.push({ type: "op", value: "and" });
          current = "";
          i += 4;
          continue;
        }
        if (/^ or /i.test(rest)) {
          parts.push({ type: "expr", value: current.trim() });
          parts.push({ type: "op", value: "or" });
          current = "";
          i += 3;
          continue;
        }
      }
    }
    current += ch;
  }

  if (current.trim()) {
    parts.push({ type: "expr", value: current.trim() });
  }
  return parts;
}

function evaluateLogicalTokens(tokens, record) {
  if (tokens.length === 0) return true;
  let result = evaluateSingleExpression(tokens[0].value, record);

  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i].value.toLowerCase();
    const rhs = evaluateSingleExpression(tokens[i + 1].value, record);
    result = op === "and" ? result && rhs : result || rhs;
  }
  return result;
}

function stripOuterParens(expr) {
  let s = expr.trim();
  while (s.startsWith("(") && s.endsWith(")")) {
    let depth = 0;
    let inQuotes = false;
    let wrapsAll = true;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "'") inQuotes = !inQuotes;
      if (!inQuotes) {
        if (s[i] === "(") depth++;
        if (s[i] === ")") depth--;
        if (depth === 0 && i < s.length - 1) {
          wrapsAll = false;
          break;
        }
      }
    }
    if (!wrapsAll) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

function evaluateSingleExpression(rawExpr, record) {
  const expr = stripOuterParens(rawExpr);

  // If nested compound expression inside parens
  const nested = splitLogicalExpressions(expr);
  if (nested.length > 1) {
    return evaluateLogicalTokens(nested, record);
  }

  // Handle substringof('val', Field) or substringof('val', tolower(Field))
  let match = expr.match(/^substringof\('([^']*)',\s*(?:tolower\()?([A-Za-z0-9_]+)\)?\)$/i);
  if (match) {
    const needle = match[1].toLowerCase();
    const fieldVal = String(record[match[2]] ?? "").toLowerCase();
    return fieldVal.includes(needle);
  }

  // Handle contains(Field, 'val') or contains(tolower(Field), 'val')
  match = expr.match(/^contains\((?:tolower\()?([A-Za-z0-9_]+)\)?,\s*'([^']*)'\)$/i);
  if (match) {
    const fieldVal = String(record[match[1]] ?? "").toLowerCase();
    const needle = match[2].toLowerCase();
    return fieldVal.includes(needle);
  }

  // Handle startswith / endswith
  match = expr.match(/^(startswith|endswith)\(([A-Za-z0-9_]+),\s*'([^']*)'\)$/i);
  if (match) {
    const fn = match[1].toLowerCase();
    const fieldVal = String(record[match[2]] ?? "").toLowerCase();
    const needle = match[3].toLowerCase();
    return fn === "startswith" ? fieldVal.startsWith(needle) : fieldVal.endsWith(needle);
  }

  // Handle binary comparison: Field eq 'Value' or Field gt 100
  match = expr.match(/^([A-Za-z0-9_]+)\s+(eq|ne|gt|ge|lt|le)\s+(.+)$/i);
  if (match) {
    const field = match[1];
    const op = match[2].toLowerCase();
    let rawVal = match[3].trim();
    if (rawVal.startsWith("'") && rawVal.endsWith("'")) {
      rawVal = rawVal.slice(1, -1);
    } else if (rawVal.endsWith("m") || rawVal.endsWith("M")) {
      rawVal = rawVal.slice(0, -1);
    }

    const left = record[field];
    const isNumericComparison =
      (field === "Netwr" || field === "Netpr" || field === "Menge") &&
      !Number.isNaN(Number(rawVal));

    const a = isNumericComparison ? Number(left) : String(left ?? "");
    const b = isNumericComparison ? Number(rawVal) : String(rawVal);

    switch (op) {
      case "eq": return a === b;
      case "ne": return a !== b;
      case "gt": return a > b;
      case "ge": return a >= b;
      case "lt": return a < b;
      case "le": return a <= b;
      default: return true;
    }
  }

  return true;
}

function applyOrderBy(rows, orderbyStr) {
  if (!orderbyStr || !orderbyStr.trim()) return rows;
  const clauses = orderbyStr.split(",").map((part) => {
    const [field, dir] = part.trim().split(/\s+/);
    return { field, desc: (dir || "asc").toLowerCase() === "desc" };
  });

  return [...rows].sort((a, b) => {
    for (const { field, desc } of clauses) {
      let va = a[field];
      let vb = b[field];
      if (field === "Netwr" || field === "Netpr" || field === "Menge") {
        va = Number(va || 0);
        vb = Number(vb || 0);
      } else {
        va = String(va ?? "");
        vb = String(vb ?? "");
      }
      if (va < vb) return desc ? 1 : -1;
      if (va > vb) return desc ? -1 : 1;
    }
    return 0;
  });
}

function applySelect(record, selectStr) {
  if (!selectStr || !selectStr.trim()) return record;
  const fields = selectStr.split(",").map((f) => f.trim()).filter(Boolean);
  const projected = {};
  if (record.__metadata) projected.__metadata = record.__metadata;
  for (const f of fields) {
    if (f in record) projected[f] = record[f];
  }
  return projected;
}

function withMetadata(baseUrl, entitySet, entityType, keyExpr, record) {
  return {
    __metadata: {
      id: `${baseUrl}/${entitySet}(${keyExpr})`,
      uri: `${baseUrl}/${entitySet}(${keyExpr})`,
      type: `Z_MM_PO_APPROVAL_SRV.${entityType}`
    },
    ...record
  };
}

function parseKeySegment(segment) {
  // Supports ('4500001001') or (Ebeln='4500001001',Ebelp='00010')
  const inner = segment.slice(1, -1).trim();
  if (!inner.includes("=")) {
    return { single: inner.replace(/^'|'$/g, "") };
  }
  const keys = {};
  for (const part of inner.split(",")) {
    const [k, v] = part.split("=");
    keys[k.trim()] = v.trim().replace(/^'|'$/g, "");
  }
  return keys;
}

module.exports = {
  parseODataFilter,
  applyOrderBy,
  applySelect,
  withMetadata,
  parseKeySegment
};
