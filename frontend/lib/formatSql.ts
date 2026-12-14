// lib/formatSql.ts
// Tek satır SQL sorgularını okunaklı, çok satırlı ve girintili formata dönüştürür.

const MAJOR_CLAUSES = [
  "LEFT OUTER JOIN",
  "RIGHT OUTER JOIN",
  "FULL OUTER JOIN",
  "LEFT JOIN",
  "RIGHT JOIN",
  "FULL JOIN",
  "INNER JOIN",
  "CROSS JOIN",
  "UNION ALL",
  "GROUP BY",
  "ORDER BY",
  "SELECT",
  "FROM",
  "JOIN",
  "WHERE",
  "HAVING",
  "LIMIT",
  "OFFSET",
  "UNION",
  "INTERSECT",
  "EXCEPT",
  "WITH",
];

const SUB_CLAUSES = ["AND", "OR", "ON"];

interface Token {
  type: "literal" | "word" | "punct" | "space";
  value: string;
}

function tokenizeSql(sql: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = sql.length;

  while (i < n) {
    const ch = sql[i];

    // Whitespace
    if (/\s/.test(ch)) {
      while (i < n && /\s/.test(sql[i])) i++;
      tokens.push({ type: "space", value: " " });
      continue;
    }

    // Quoted string or identifier ('...', "...", `...`)
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      let val = ch;
      i++;
      while (i < n) {
        val += sql[i];
        if (sql[i] === quote) {
          if (i + 1 < n && sql[i + 1] === quote) {
            i++;
            val += sql[i];
          } else {
            i++;
            break;
          }
        }
        i++;
      }
      tokens.push({ type: "literal", value: val });
      continue;
    }

    // Word / identifier / number
    if (/[a-zA-Z0-9_$.*]/.test(ch)) {
      let val = "";
      while (i < n && /[a-zA-Z0-9_$.*]/.test(sql[i])) {
        val += sql[i];
        i++;
      }
      tokens.push({ type: "word", value: val });
      continue;
    }

    // Punctuation (parentheses, commas, operators, semicolons)
    tokens.push({ type: "punct", value: ch });
    i++;
  }

  return tokens;
}

export function formatSQL(sql: string): string {
  if (!sql || !sql.trim()) return "";

  const tokens = tokenizeSql(sql.trim()).filter((t) => t.type !== "space");
  if (tokens.length === 0) return sql.trim();

  const out: string[] = [];
  let parenDepth = 0;
  let inSelect = false;
  let inBetween = false;
  let i = 0;

  const baseIndent = () => "  ".repeat(parenDepth);

  const pushSpaceIfNeeded = () => {
    if (out.length === 0) return;
    const last = out[out.length - 1];
    if (!last.endsWith("\n") && !last.endsWith(" ") && !last.endsWith("(")) {
      out.push(" ");
    }
  };

  while (i < tokens.length) {
    const tok = tokens[i];

    // Çok kelimeli veya tek kelimeli anahtar sözcük eşleşmesi (yalnızca word token'larında)
    if (tok.type === "word") {
      // 3 kelimeli, 2 kelimeli, 1 kelimeli clause kontrolü
      let matchedClause: string | null = null;
      let consumed = 1;

      for (const clause of MAJOR_CLAUSES) {
        const parts = clause.split(" ");
        if (i + parts.length <= tokens.length) {
          const ok = parts.every(
            (p, idx) =>
              tokens[i + idx].type === "word" &&
              tokens[i + idx].value.toUpperCase() === p
          );
          if (ok) {
            matchedClause = clause;
            consumed = parts.length;
            break;
          }
        }
      }

      if (matchedClause) {
        inSelect = matchedClause === "SELECT";
        inBetween = false;
        if (out.length > 0) {
          out.push("\n" + baseIndent());
        }
        out.push(matchedClause);
        if (matchedClause === "SELECT") {
          out.push("\n" + baseIndent() + "  ");
        } else {
          out.push(" ");
        }
        i += consumed;
        continue;
      }

      const upperWord = tok.value.toUpperCase();
      if (upperWord === "BETWEEN") {
        inBetween = true;
      } else if (SUB_CLAUSES.includes(upperWord)) {
        if (upperWord === "AND" && inBetween) {
          inBetween = false;
          pushSpaceIfNeeded();
          out.push("AND ");
          i++;
          continue;
        }
        out.push("\n" + baseIndent() + "  " + upperWord + " ");
        i++;
        continue;
      }

      pushSpaceIfNeeded();
      out.push(tok.value);
      i++;
      continue;
    }

    if (tok.type === "punct") {
      if (tok.value === "(") {
        // Fonksiyon çağrısı mı yoksa alt sorgu/grup mu?
        const prev = i > 0 ? tokens[i - 1] : null;
        const isFunc =
          prev?.type === "word" &&
          !MAJOR_CLAUSES.some((c) => c.endsWith(prev.value.toUpperCase())) &&
          !["AND", "OR", "ON", "IN", "AS", "NOT", "EXISTS"].includes(
            prev.value.toUpperCase()
          );
        if (!isFunc) pushSpaceIfNeeded();
        out.push("(");
        parenDepth++;
        i++;
        continue;
      }

      if (tok.value === ")") {
        parenDepth = Math.max(0, parenDepth - 1);
        out.push(")");
        i++;
        continue;
      }

      if (tok.value === ",") {
        if (inSelect && parenDepth === 0) {
          out.push(",\n" + baseIndent() + "  ");
        } else {
          out.push(", ");
        }
        i++;
        continue;
      }

      if (tok.value === ";") {
        out.push(";");
        i++;
        continue;
      }

      // Operatörler (=, <, >, +, -, /, etc.)
      if (["=", "<", ">", "!", "+", "-", "/"].includes(tok.value)) {
        // Birleşik operatörleri (!=, <=, >=, <>) boşluksuz birleştir
        const prevChar = out.length > 0 ? out[out.length - 1] : "";
        if (["!", "<", ">"].includes(prevChar) && ["=", ">"].includes(tok.value)) {
          out.push(tok.value);
        } else {
          pushSpaceIfNeeded();
          out.push(tok.value);
        }
        i++;
        continue;
      }

      out.push(tok.value);
      i++;
      continue;
    }

    // Literal
    pushSpaceIfNeeded();
    out.push(tok.value);
    i++;
  }

  return out
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
