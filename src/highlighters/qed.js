import { Highlighter } from "./base.js";

export class QedHighlighter extends Highlighter {
  constructor(doc) {
    super(doc);
    this.keywords = new Set([
      "import",
      "public",
      "private",
      "struct",
      "trait",
      "enum",
      "mutating",
      "static",
      "func",
      "inout",
      "let",
      "const",
      "return",
      "break",
      "continue",
      "if",
      "else",
      "while",
      "for",
      "match",
      "try",
      "catch",
      "finally",
      "throw",
      "throws",
      "this",
      "to",
      "until",
      "by",
      "div",
      "cross",
      "inter",
      "union",
      "in",
      "within",
      "with",
    ]);
    this.types = new Set([
      "Boolean",
      "Int",
      "BigInt",
      "Float",
      "Double",
      "String",
      "Vector",
      "Matrix",
      "Complex",
      "List",
      "Set",
      "Deque",
      "Heap",
      "Map",
      "Void",
    ]);
    this.literals = new Set(["true", "false", "None"]);
    this.unicodeKeywords = new Set(["∀"]);
    this.unicodeTypes = new Set(["ℝ", "ℂ", "ℤ"]);
    this.unicodeLiterals = new Set(["∅"]);
  }

  tokenize(lineIdx) {
    const line = this.doc.lineAt(lineIdx);
    const stateIn = lineIdx > 0 ? this.doc.lineAt(lineIdx - 1).lastState : "normal";

    if (
      line._tokCache &&
      line._tokContent === line.content &&
      line._tokStateIn === stateIn
    ) {
      line.lastState = line._tokStateOut;
      return line._tokCache;
    }

    const tokens = [];
    let i = 0;
    let state = stateIn;
    const s = line.content;

    let commentDepth = state.startsWith("comment:")
      ? Number(state.slice("comment:".length))
      : 0;

    while (i < s.length) {
      // Continuing nested /* ... */ block comment
      if (commentDepth > 0) {
        const start = i;
        while (i < s.length && commentDepth > 0) {
          if (s[i] === "/" && s[i + 1] === "*") {
            commentDepth++;
            i += 2;
          } else if (s[i] === "*" && s[i + 1] === "/") {
            commentDepth--;
            i += 2;
          } else {
            i++;
          }
        }
        tokens.push({ val: s.slice(start, i), type: "comment" });
        state = commentDepth > 0 ? `comment:${commentDepth}` : "normal";
        continue;
      }

      // Continuing multiline string
      if (state === "string") {
        const start = i;
        while (i < s.length) {
          if (s[i] === "\\" && i + 1 < s.length) {
            i += 2;
          } else if (s[i] === '"') {
            i++;
            state = "normal";
            break;
          } else {
            i++;
          }
        }
        tokens.push({ val: s.slice(start, i), type: "string" });
        continue;
      }

      const ch = s[i];

      // Whitespace
      if (/\s/.test(ch)) {
        const start = i;
        while (i < s.length && /\s/.test(s[i])) i++;
        tokens.push({ val: s.slice(start, i), type: "default" });
        continue;
      }

      // Line comment (//) & doc comment (///)
      if (ch === "/" && s[i + 1] === "/") {
        if (s[i + 2] === "/") {
          tokens.push({ val: s.slice(i), type: "docComment" });
          break;
        }
        tokens.push({ val: s.slice(i), type: "comment" });
        break;
      }

      // Block comment start (/*)
      if (ch === "/" && s[i + 1] === "*") {
        commentDepth = 1;
        const start = i;
        i += 2;
        while (i < s.length && commentDepth > 0) {
          if (s[i] === "/" && s[i + 1] === "*") {
            commentDepth++;
            i += 2;
          } else if (s[i] === "*" && s[i + 1] === "/") {
            commentDepth--;
            i += 2;
          } else {
            i++;
          }
        }
        tokens.push({ val: s.slice(start, i), type: "comment" });
        state = commentDepth > 0 ? `comment:${commentDepth}` : "normal";
        continue;
      }

      // String literal
      if (ch === '"') {
        const start = i++;
        let closed = false;
        while (i < s.length) {
          if (s[i] === "\\" && i + 1 < s.length) {
            i += 2;
          } else if (s[i] === '"') {
            i++;
            closed = true;
            break;
          } else {
            i++;
          }
        }
        if (!closed) state = "string";
        tokens.push({ val: s.slice(start, i), type: "string" });
        continue;
      }

      // Numbers
      if (ch >= "0" && ch <= "9") {
        const start = i;
        while (i < s.length && s[i] >= "0" && s[i] <= "9") i++;
        if (s[i] === "." && s[i + 1] >= "0" && s[i + 1] <= "9") {
          i++;
          while (i < s.length && s[i] >= "0" && s[i] <= "9") i++;
        }
        if (s[i] === "e" || s[i] === "E") {
          const a = s[i + 1] ?? "";
          const b = s[i + 2] ?? "";
          if (
            (a >= "0" && a <= "9") ||
            ((a === "+" || a === "-") && b >= "0" && b <= "9")
          ) {
            i++;
            if (a === "+" || a === "-") i++;
            while (i < s.length && s[i] >= "0" && s[i] <= "9") i++;
          }
        }
        if (
          s[i] === "i" &&
          !/^[a-zA-Z0-9_\u0370-\u03FF]$/.test(s[i + 1] ?? "")
        ) {
          i++;
        }
        tokens.push({ val: s.slice(start, i), type: "literal" });
        continue;
      }

      // Identifiers, Greek symbols, Keywords, Types, Literals
      if (/^[a-zA-Z_\u0370-\u03FF]$/.test(ch)) {
        const start = i;
        while (i < s.length && /^[a-zA-Z0-9_\u0370-\u03FF]$/.test(s[i])) i++;
        const word = s.slice(start, i);
        let type = "identifier";
        if (this.keywords.has(word)) type = "keyword";
        else if (this.types.has(word)) type = "type";
        else if (this.literals.has(word)) type = "literal";
        tokens.push({ val: word, type });
        continue;
      }

      if (this.unicodeKeywords.has(ch)) {
        tokens.push({ val: ch, type: "keyword" });
        i++;
        continue;
      }
      if (this.unicodeTypes.has(ch)) {
        tokens.push({ val: ch, type: "type" });
        i++;
        continue;
      }
      if (this.unicodeLiterals.has(ch)) {
        tokens.push({ val: ch, type: "literal" });
        i++;
        continue;
      }

      // Operators & delimiters
      tokens.push({ val: ch, type: "operator" });
      i++;
    }

    line.lastState = state;
    line._tokCache = tokens;
    line._tokContent = s;
    line._tokStateIn = stateIn;
    line._tokStateOut = state;
    return tokens;
  }
}
