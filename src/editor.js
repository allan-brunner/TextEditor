import { TextDocument } from "./model/document.js";
import { Renderer } from "./view/renderer.js";
import { Theme } from "./view/theme.js";
import { InputController } from "./controller/input.js";
import { initHighlighter } from "./highlighters/index.js";
import { saveDocument, deleteDocument } from "./storage.js";
import { analyze } from "./qed/core/analyzer.js";
import { createModuleLoader } from "./qed/core/modules.js";
import { findHover, getCompletions } from "./qed/core/intellisense.js";
import { Compiler } from "./qed/compiler/compiler.js";
import { disassembleProgram } from "./qed/vm/disassembler.js";
import { QED_TUTORIALS } from "./tutorials.js";

const MATH_SYMBOLS = [
  // Quantifiers, logic & arrows
  { cmd: "forall", aliases: ["all"], sym: "∀", kind: "keyword", detail: "∀  (for)", doc: "Loop / universal quantifier alias for `for` (`∀ x ∈ xs { ... }`).", priority: 0 },
  { cmd: "in", aliases: [], sym: "∈", kind: "keyword", detail: "∈  (in)", doc: "Membership check or loop binder (`x ∈ S`, `∀ x ∈ xs`).", priority: 0 },
  { cmd: "notin", aliases: [], sym: "∉", kind: "keyword", detail: "∉  (not in)", doc: "Negated membership check (`x ∉ S`, desugars to `¬(x in S)`).", priority: 0 },
  { cmd: "and", aliases: ["land", "wedge"], sym: "∧", kind: "keyword", detail: "∧  (&&)", doc: "Logical conjunction (`a ∧ b`).", priority: 0 },
  { cmd: "or", aliases: ["lor", "vee"], sym: "∨", kind: "keyword", detail: "∨  (||)", doc: "Logical disjunction (`a ∨ b`).", priority: 0 },
  { cmd: "neg", aliases: ["not", "lnot"], sym: "¬", kind: "keyword", detail: "¬  (!)", doc: "Logical negation (`¬p`).", priority: 0 },
  { cmd: "to", aliases: ["rarrow"], sym: "→", kind: "keyword", detail: "→  (->)", doc: "Function type arrow (`(ℝ) → ℝ`).", priority: 0 },
  { cmd: "implies", aliases: ["Rightarrow", "Rarrow"], sym: "⇒", kind: "keyword", detail: "⇒  (=>)", doc: "Lambda, match arm, or expression-body arrow (`x ⇒ x ** 2`).", priority: 0 },

  // Sets, comparisons & algebra
  { cmd: "cup", aliases: ["union"], sym: "∪", kind: "keyword", detail: "∪  (union)", doc: "Set union (`A ∪ B`).", priority: 0 },
  { cmd: "cap", aliases: ["inter"], sym: "∩", kind: "keyword", detail: "∩  (inter)", doc: "Set intersection (`A ∩ B`).", priority: 0 },
  { cmd: "setminus", aliases: [], sym: "∖", kind: "keyword", detail: "∖  (\\)", doc: "Set difference (`A ∖ B`).", priority: 0 },
  { cmd: "empty", aliases: ["emptyset"], sym: "∅", kind: "const", detail: "∅  (Set<T>)", doc: "Empty set literal (`let s: Set<ℤ> = ∅;`).", priority: 0 },
  { cmd: "le", aliases: ["leq"], sym: "≤", kind: "keyword", detail: "≤  (<=)", doc: "Less than or equal (`a ≤ b`).", priority: 0 },
  { cmd: "ge", aliases: ["geq"], sym: "≥", kind: "keyword", detail: "≥  (>=)", doc: "Greater than or equal (`a ≥ b`).", priority: 0 },
  { cmd: "ne", aliases: ["neq"], sym: "≠", kind: "keyword", detail: "≠  (!=)", doc: "Not equal (`a ≠ b`).", priority: 0 },
  { cmd: "approx", aliases: [], sym: "≈", kind: "keyword", detail: "≈  (~=)", doc: "Approximate equality (`a ≈ b ± 1e-6`).", priority: 0 },
  { cmd: "pm", aliases: [], sym: "±", kind: "keyword", detail: "±  (within)", doc: "Tolerance operator for approximate equality (`a ≈ b ± tol`).", priority: 0 },
  { cmd: "cdot", aliases: ["dot"], sym: "·", kind: "keyword", detail: "·  (*)", doc: "Scalar multiplication, dot product, or matrix product.", priority: 0 },
  { cmd: "times", aliases: ["cross"], sym: "×", kind: "keyword", detail: "×  (cross)", doc: "3D vector cross product (`u × v`).", priority: 0 },
  { cmd: "sqrt", aliases: [], sym: "√", kind: "keyword", detail: "√  (.sqrt)", doc: "Prefix square root (`√(x ** 2 + y ** 2)`).", priority: 0 },

  // Number sets / types
  { cmd: "R", aliases: ["RR"], sym: "ℝ", kind: "type", detail: "ℝ  (Double)", doc: "Real numbers (64-bit `Double`).", priority: 1 },
  { cmd: "C", aliases: ["CC"], sym: "ℂ", kind: "type", detail: "ℂ  (Complex)", doc: "Complex numbers (`Complex`).", priority: 1 },
  { cmd: "Z", aliases: ["ZZ"], sym: "ℤ", kind: "type", detail: "ℤ  (Int)", doc: "Integers (`Int`).", priority: 1 },

  // Greek letters
  ...[
    ["pi", "π", "Archimedes' constant π ≈ 3.141592653589793."],
    ["tau", "τ", "Full circle constant τ = 2π ≈ 6.283185307179586."],
    ["theta", "θ"], ["alpha", "α"], ["beta", "β"], ["gamma", "γ"],
    ["delta", "δ"], ["epsilon", "ε"], ["zeta", "ζ"], ["eta", "η"],
    ["iota", "ι"], ["kappa", "κ"], ["lambda", "λ"], ["mu", "μ"],
    ["nu", "ν"], ["xi", "ξ"], ["rho", "ρ"], ["sigma", "σ"],
    ["upsilon", "υ"], ["phi", "φ"], ["chi", "χ"], ["psi", "ψ"], ["omega", "ω"],
    ["Gamma", "Γ"], ["Delta", "Δ"], ["Theta", "Θ"], ["Lambda", "Λ"],
    ["Xi", "Ξ"], ["Pi", "Π"], ["Sigma", "Σ"], ["Phi", "Φ"], ["Psi", "Ψ"], ["Omega", "Ω"],
  ].map(([cmd, sym, doc]) => ({
    cmd,
    aliases: [],
    sym,
    kind: "const",
    detail: sym,
    doc: doc ?? `Greek letter \`${sym}\`.`,
    priority: 2,
  })),
];

const MATH_ABBREVS = Object.fromEntries(
  MATH_SYMBOLS.flatMap((entry) => [
    [entry.cmd, entry.sym],
    ...entry.aliases.map((a) => [a, entry.sym]),
  ]),
);

export class Editor {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);

    this.documents = new Map();
    this.activeDoc = null;

    // Tab renaming state
    this.renamingTabId = null;
    this.renameDoc = null;

    this.caretVisible = true;
    this.skipCaretChange = false;
    this.saveTimer = null;
    this.mousePos = null;

    this.compositionText = "";

    this.bottomTab = "console"; // "console" | "plot"
    this.plotSeries = [];

    // Console state
    this.consoleOpen = false;
    this.consoleOpenLine = false;
    this.consoleLogs = [
      {
        type: "info",
        text: "IDE Console ready. Press Ctrl+J or click '>_ Console' to toggle.",
      },
    ];
    this.consoleScrollY = 0;
    this.consoleSelection = null;
    this.consoleFocused = false;

    this.fileHandles = new WeakMap();
    this.saveStatus = null;
    this.saveStatusTimer = null;
    this.dirtyDocs = new Set();

    this.plotView = null;

    this.bytecodeLines = [];
    this.bytecodeScrollY = 0;
    this.bytecodeStale = false;
    this.lastValidAnalysis = null;

    this.diagnostics = [];
    this.analysisTimer = null;

    this.hoverInfo = null;
    this.ctrlHoverTarget = null;
    this.hoverTimer = null;
    this.hoverEntries = [];
    this.analyzedDocKey = null;
    this._rafId = 0;
    this.completionMenu = null;
    this.completionTimer = null;

    this.worker = null;
    this.isRunning = false;

    this.tutorialMenuOpen = false;

    this.openDocument("welcome.txt");

    this.input = new InputController(this, canvas);
  }

  openDocument(id, initialText = null) {
    let doc = this.documents.get(id);
    if (!doc) {
      doc = new TextDocument(id, initialText);
      this.documents.set(id, doc);
    } else if (initialText !== null) {
      doc.setText(initialText);
    }
    this.switchDocument(id);
    return doc;
  }

  switchDocument(id) {
    this.tutorialMenuOpen = false;
    this.closeCompletions(false);
    this.clearHover(false);
    this.ctrlHoverTarget = null;
    const doc = this.documents.get(id);
    if (!doc) return;
    if (this.renamingTabId && this.renamingTabId !== id) {
      this.finishRenameTab(true);
    }
    this.activeDoc = doc;
    this.syncMetadataAndStates(0);
    this.bytecodeLines = [];
    this.bytecodeScrollY = 0;
    this.bytecodeStale = false;
    this.lastValidAnalysis = null;
    this.analyzeActiveDocument();
    this.render();
  }

  createNewTab() {
    if (this.renamingTabId) this.finishRenameTab(true);
    let index = 1;
    while (this.documents.has(`script_${index}.qed`)) {
      index++;
    }
    const id = `script_${index}.qed`;
    const starter = `// ${id}\n\n`;
    this.openDocument(id, starter);
    this.scheduleSave();
  }

  get targetDoc() {
    return this.renamingTabId ? this.renameDoc : this.activeDoc;
  }

  setCompositionText(text) {
    this.compositionText = text;
    this.resetCaretBlink();
    this.render();
  }

  _isMathAbbrevAllowed(doc, lineIdx, col) {
    const prevState = lineIdx > 0 ? doc.lineAt(lineIdx - 1).lastState : "normal";
    if (prevState.startsWith("comment:") || prevState === "string") return false;

    const before = doc.lineAt(lineIdx).content.slice(0, col);
    const stack = [];
    let inBlockComment = false;

    for (let i = 0; i < before.length; i++) {
      const ch = before[i];
      const next = before[i + 1] ?? "";

      if (inBlockComment) {
        if (ch === "*" && next === "/") { inBlockComment = false; i++; }
        continue;
      }

      const top = stack[stack.length - 1];
      if (top === "str") {
        if (ch === "\\") { i++; continue; }
        if (ch === "$" && next === "{") { stack.push({ kind: "interp", depth: 1 }); i++; continue; }
        if (ch === '"') stack.pop();
        continue;
      }

      if (ch === "/" && next === "/") return false;
      if (ch === "/" && next === "*") { inBlockComment = true; i++; continue; }
      if (ch === '"') { stack.push("str"); continue; }
      if (top && top.kind === "interp") {
        if (ch === "{") top.depth++;
        else if (ch === "}") {
          top.depth--;
          if (top.depth === 0) stack.pop();
        }
      }
    }

    return !inBlockComment && stack[stack.length - 1] !== "str";
  }

  _getMathSymbolCompletions(doc) {
    const { line, col } = doc.cursor;
    const before = doc.lineAt(line).content.slice(0, col);
    const match = before.match(/(?:^|[^\\])\\([A-Za-z]*)$/);
    if (!match) return null;

    const query = match[1];
    const backslashCol = col - (1 + query.length);
    if (!this._isMathAbbrevAllowed(doc, line, backslashCol)) return null;

    const lower = query.toLowerCase();
    const ranked = [];

    for (const entry of MATH_SYMBOLS) {
      const names = [entry.cmd, ...entry.aliases];
      let bestTier = Infinity;
      let matchedName = entry.cmd;

      if (!query) {
        bestTier = 1;
      } else {
        for (const name of names) {
          let tier = Infinity;
          if (name === query) tier = 0;
          else if (name.startsWith(query)) tier = 1;
          else if (name.toLowerCase().startsWith(lower)) tier = 2;
          else if (name.toLowerCase().includes(lower)) tier = 3;

          if (tier < bestTier) {
            bestTier = tier;
            matchedName = name;
          }
        }
      }

      if (bestTier === Infinity) continue;
      ranked.push({
        tier: bestTier,
        priority: entry.priority,
        item: {
          label: `\\${matchedName}`,
          kind: entry.kind,
          detail: entry.detail,
          doc: entry.doc,
          insertText: entry.sym,
          sortPriority: entry.priority,
        },
      });
    }

    ranked.sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.item.label.localeCompare(b.item.label);
    });

    return {
      items: ranked.map((r) => r.item),
      replaceStartCol: backslashCol + 1,
      replaceEndCol: col + 1,
      triggerKind: "symbol",
    };
  }

  tryExpandMathAbbreviation() {
    if (this.renamingTabId || this.currentLang !== "QED" || !this.activeDoc) {
      return false;
    }
    const doc = this.activeDoc;
    if (doc.inSelection) return false;

    const { line, col } = doc.cursor;
    const before = doc.lineAt(line).content.slice(0, col);
    const match = before.match(/(?:^|[^\\])\\([A-Za-z]+)$/);
    if (!match) return false;
    const cmdLen = 1 + match[1].length;
    const startCol = col - cmdLen;
    if (!this._isMathAbbrevAllowed(doc, line, startCol)) return false;

    const sym = MATH_ABBREVS[match[1]];
    if (!sym) return false;

    doc.inSelection = true;
    doc.selection = {
      start: { line, col: startCol },
      end: { line, col },
    };
    doc.insertText(sym);
    this.onDocumentChanged(line);
    return true;
  }

  insertText(text) {
    const doc = this.targetDoc;
    if (!doc || !text) return;

    const isRenaming = Boolean(this.renamingTabId);
    const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const editLine = doc.inSelection
      ? doc.getOrderedSelection().start.line
      : doc.cursor.line;

    let completionAction = null;

    if (isRenaming) {
      const clean = normalized.replace(/\n/g, "");
      if (!clean) return;
      doc.insertText(clean);
    } else {
      this.clearConsoleSelection(false);
      doc.insertText(normalized);
      this.onDocumentChanged(editLine);
      this.renderer.ensureVisibleCursor(doc, this.consoleOpen);
      this.clearHover(false);

      if (this.currentLang === "QED") {
        const lastChar = normalized[normalized.length - 1];
        const linePrefix = doc
          .lineAt(doc.cursor.line)
          .content.slice(0, doc.cursor.col);

        if (lastChar === ".") {
          completionAction = { manual: true, delay: 0 };
        } else if (lastChar === '"' && /^\s*import\s+"$/.test(linePrefix)) {
          completionAction = { manual: true, delay: 0 };
        } else if (/(?:^|[^\\])\\[A-Za-z]*$/.test(linePrefix)) {
          completionAction = { manual: true, delay: 0 };
        } else if (/[a-zA-Z0-9_\u0370-\u03FF]/.test(lastChar)) {
          const wordMatch = linePrefix.match(/[a-zA-Z0-9_\u0370-\u03FF]+$/);
          const wordLen = wordMatch ? wordMatch[0].length : 0;
          if (this.completionMenu || wordLen >= 2) {
            completionAction = { manual: false, delay: 60 };
          } else {
            this.closeCompletions(false);
          }
        } else {
          this.closeCompletions(false);
        }
      }
    }

    // Paint the typed character immediately before running IntelliSense
    this.resetCaretBlink();
    this.input?.syncCaretBounds?.();
    this.render();

    if (completionAction) {
      this.scheduleCompletions(completionAction.manual, completionAction.delay);
    }
  }

  createModuleLoader() {
    return createModuleLoader((file) => this.documents.get(file)?.getText());
  }

  startRenameTab(id) {
    this.closeCompletions(false);
    this.clearHover(false);
    if (!this.documents.has(id)) return;
    this.switchDocument(id);
    this.renamingTabId = id;
    this.renameDoc = new TextDocument("__rename__", id);

    const dotIdx = id.lastIndexOf(".");
    const endCol = dotIdx > 0 ? dotIdx : id.length;
    this.renameDoc.selection = {
      start: { line: 0, col: 0 },
      end: { line: 0, col: endCol },
    };
    this.renameDoc.inSelection = endCol > 0;
    this.renameDoc.setCursor(0, endCol);

    this.resetCaretBlink();
    this.render();
  }

  async finishRenameTab(commit = true) {
    if (!this.renamingTabId) return;
    const oldId = this.renamingTabId;
    const newId = this.renameDoc ? this.renameDoc.lineAt(0).content.trim() : "";

    this.renamingTabId = null;
    this.renameDoc = null;

    if (!commit || !newId || newId === oldId || this.documents.has(newId)) {
      this.render();
      return;
    }

    const updatedMap = new Map();
    for (const [key, doc] of this.documents) {
      if (key === oldId) {
        doc.id = newId;
        updatedMap.set(newId, doc);
        this.fileHandles.delete(doc);
      } else {
        updatedMap.set(key, doc);
      }
    }
    this.documents = updatedMap;

    this.syncMetadataAndStates(0);
    this.analyzeActiveDocument();
    this.render();

    const renamedDoc = this.documents.get(newId);
    if (renamedDoc) {
      await saveDocument({
        id: newId,
        text: renamedDoc.getText(),
        updatedAt: Date.now(),
      });
    }
    await deleteDocument(oldId);
    this.scheduleSave();
  }

  analyzeActiveDocument() {
    if (!this.activeDoc || this.currentLang !== "QED") {
      this.diagnostics = [];
      this.hoverEntries = [];
      this.analyzedDocKey = null;
      this.bytecodeLines = [];
      this.bytecodeStale = false;
      this.lastValidAnalysis = null;
      return null;
    }
    const result = analyze(this.activeDoc.getText(), {
      file: this.activeDoc.id,
      moduleLoader: this.createModuleLoader(),
      collectIntelliSense: true,
    });
    this.diagnostics = result.diagnostics;
    this.hoverEntries = result.hoverEntries ?? [];
    this.analyzedDocKey = `${this.activeDoc.id}:${this.activeDoc.version}`;

    if (result.ok) {
      this.lastValidAnalysis = result;
      this.bytecodeStale = false;
      if (this.consoleOpen && this.bottomTab === "bytecode") {
        this.refreshBytecode(result);
      }
    } else {
      this.bytecodeStale = true;
    }
    return result;
  }

  async closeDocument(id) {
    if (this.renamingTabId === id) {
      this.renamingTabId = null;
      this.renameDoc = null;
    }
    if (this.documents.size <= 1 || !this.documents.has(id)) return;
    this.documents.delete(id);
    await deleteDocument(id);

    if (this.activeDoc.id === id) {
      const firstRemainingId = this.documents.keys().next().value;
      this.switchDocument(firstRemainingId);
    } else {
      this.analyzeActiveDocument();
      this.render();
    }
  }

  syncMetadataAndStates(startLine = 0) {
    const { lang, theme } = this.activeDoc.getMetadata();
    if (this.currentLang !== lang || this.highlighter?.doc !== this.activeDoc) {
      this.currentLang = lang;
      this.highlighter = initHighlighter(lang, this.activeDoc);
      startLine = 0;
    }
    this.theme = Theme.get(theme);
    this.highlighter.updateStates(startLine);
  }

  onDocumentChanged(startLine = 0) {
    this.syncMetadataAndStates(startLine);
    this.scheduleSave();
    this.scheduleAnalysis();
  }

  refreshBytecode(analysisResult = null) {
    if (!this.activeDoc || this.currentLang !== "QED") {
      this.bytecodeLines = [];
      return;
    }
    const docKey = `${this.activeDoc.id}:${this.activeDoc.version}`;
    if (!analysisResult && this.analyzedDocKey !== docKey) {
      if (this.analysisTimer) {
        clearTimeout(this.analysisTimer);
        this.analysisTimer = null;
      }
      this.analyzeActiveDocument();
      return;
    }
    const res = analysisResult ?? this.lastValidAnalysis;
    if (!res || !res.ok) {
      this.bytecodeStale = true;
      return;
    }
    try {
      const proto = new Compiler().compileProgram(res.ast, false, res);
      const text = disassembleProgram(proto);
      this.bytecodeLines = text.split("\n").map((raw) => {
        const locMatch = raw.match(/^\d{4,}\s+(\d+):(\d+)\s+/);
        return {
          text: raw,
          isHeader: raw.startsWith("== "),
          ...(locMatch
            ? { line: Number(locMatch[1]), column: Number(locMatch[2]) }
            : {}),
        };
      });
      this.bytecodeStale = false;
      const lineH = this.renderer.consoleLineHeight;
      const visibleH =
        this.renderer.consoleHeight - this.renderer.consoleHeaderHeight - 16;
      const maxScroll = Math.max(0, this.bytecodeLines.length * lineH - visibleH);
      this.bytecodeScrollY = Math.min(this.bytecodeScrollY, maxScroll);
    } catch (err) {
      this.bytecodeLines = [
        { text: `Disassembly error: ${err?.message ?? err}`, isHeader: false },
      ];
      this.bytecodeStale = true;
    }
  }

  _getIntelliSenseOptions() {
    return {
      file: this.activeDoc?.id,
      moduleLoader: this.createModuleLoader(),
      availableFiles: [...this.documents.keys()],
    };
  }

  // --- Hover Cards ---

  clearHover(shouldRender = true) {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    if (this.hoverInfo) {
      this.hoverInfo = null;
      if (shouldRender) this.render();
    }
  }

  scheduleHover(x, y) {
    if (
      this.currentLang !== "QED" ||
      !this.activeDoc ||
      this.renamingTabId ||
      this.completionMenu ||
      this.tutorialMenuOpen
    ) {
      this.clearHover();
      return;
    }

    const r = this.renderer;
    const h = this.canvas.height / r.dpr;
    const editorBottom = this.consoleOpen ? h - r.consoleHeight : h;

    if (y <= r.topBarHeight || y >= editorBottom || x < r.paddingWidth) {
      this.clearHover();
      return;
    }

    const doc = this.activeDoc;
    const lineIdx = Math.floor(
      (y - r.topBarHeight + doc.scrollY - r.paddingHeight) / r.lineHeight,
    );
    const colIdx = Math.floor((x + doc.scrollX - r.paddingWidth) / r.charWidth);

    if (lineIdx < 0 || lineIdx >= doc.getNbLines() || colIdx < 0) {
      this.clearHover();
      return;
    }

    const lineContent = doc.lineAt(lineIdx).content;
    if (colIdx >= lineContent.length || /\s/.test(lineContent[colIdx])) {
      this.clearHover();
      return;
    }

    const line = lineIdx + 1;
    const col = colIdx + 1;

    // Keep existing card stable while the mouse moves within the same token span
    if (
      this.hoverInfo &&
      this.hoverInfo.line === line &&
      col >= this.hoverInfo.column &&
      col < this.hoverInfo.column + this.hoverInfo.length
    ) {
      return;
    }

    if (this.hoverInfo) {
      this.hoverInfo = null;
      this.render();
    }

    if (this.hoverTimer) clearTimeout(this.hoverTimer);
    const targetDoc = doc;
    this.hoverTimer = setTimeout(() => {
      this.hoverTimer = null;
      if (this.activeDoc !== targetDoc || this.completionMenu) return;
      const docKey = `${targetDoc.id}:${targetDoc.version}`;
      if (this.analyzedDocKey !== docKey) {
        if (this.analysisTimer) {
          clearTimeout(this.analysisTimer);
          this.analysisTimer = null;
        }
        this.analyzeActiveDocument();
      }
      const info = findHover(this.hoverEntries, line, col);
      if (info) {
        this.hoverInfo = info;
        this.render();
      }
    }, 180);
  }

  getDefinitionAtPixel(x, y) {
    if (
      this.currentLang !== "QED" ||
      !this.activeDoc ||
      this.renamingTabId ||
      this.completionMenu ||
      this.tutorialMenuOpen
    ) {
      return null;
    }

    const r = this.renderer;
    const h = this.canvas.height / r.dpr;
    const editorBottom = this.consoleOpen ? h - r.consoleHeight : h;
    if (y <= r.topBarHeight || y >= editorBottom || x < r.paddingWidth) {
      return null;
    }

    const doc = this.activeDoc;
    const lineIdx = Math.floor(
      (y - r.topBarHeight + doc.scrollY - r.paddingHeight) / r.lineHeight,
    );
    const colIdx = Math.floor((x + doc.scrollX - r.paddingWidth) / r.charWidth);
    if (lineIdx < 0 || lineIdx >= doc.getNbLines() || colIdx < 0) return null;

    const lineText = doc.lineAt(lineIdx).content;
    if (colIdx >= lineText.length || /\s/.test(lineText[colIdx])) return null;

    const docKey = `${doc.id}:${doc.version}`;
    if (this.analyzedDocKey !== docKey) {
      if (this.analysisTimer) {
        clearTimeout(this.analysisTimer);
        this.analysisTimer = null;
      }
      this.analyzeActiveDocument();
    }

    const entry = findHover(this.hoverEntries, lineIdx + 1, colIdx + 1);
    return entry?.definition ? entry : null;
  }

  updateCtrlHover(x, y, ctrlHeld) {
    const next =
      ctrlHeld && x != null && y != null
        ? this.getDefinitionAtPixel(x, y)
        : null;
    const prev = this.ctrlHoverTarget;
    const changed =
      Boolean(prev) !== Boolean(next) ||
      (prev &&
        next &&
        (prev.line !== next.line ||
          prev.column !== next.column ||
          prev.length !== next.length));
    if (changed) {
      this.ctrlHoverTarget = next;
      this.render();
    }
  }

  goToDefinitionAt(x, y) {
    const entry = this.getDefinitionAtPixel(x, y);
    if (!entry?.definition) return false;
    const { file, line, column } = entry.definition;
    this.closeCompletions(false);
    this.clearHover(false);
    this.ctrlHoverTarget = null;
    this.jumpToLocation(file ?? this.activeDoc?.id, line, column);
    return true;
  }

  closeCompletions(shouldRender = true) {
    if (this.completionTimer) {
      clearTimeout(this.completionTimer);
      this.completionTimer = null;
    }
    if (!this.completionMenu) return;
    this.completionMenu = null;
    if (shouldRender) this.render();
  }

  scheduleCompletions(manual = false, delayMs = 60) {
    if (this.completionTimer) clearTimeout(this.completionTimer);
    const targetDoc = this.activeDoc;
    this.completionTimer = setTimeout(() => {
      this.completionTimer = null;
      if (this.activeDoc !== targetDoc) return;
      this.triggerCompletions(manual);
    }, delayMs);
  }

  triggerCompletions(manual = false) {
    if (this.completionTimer) {
      clearTimeout(this.completionTimer);
      this.completionTimer = null;
    }
    this.tutorialMenuOpen = false;
    if (this.renamingTabId || this.currentLang !== "QED" || !this.activeDoc) {
      this.closeCompletions();
      return;
    }

    const doc = this.activeDoc;
    const symbolResult = this._getMathSymbolCompletions(doc);
    const result =
      symbolResult ??
      getCompletions(
        doc.getText(),
        doc.cursor.line + 1,
        doc.cursor.col + 1,
        this._getIntelliSenseOptions(),
      );

    const prefixLen = result.replaceEndCol - result.replaceStartCol;
    if (
      !manual &&
      result.triggerKind === "identifier" &&
      prefixLen < (this.completionMenu ? 1 : 2)
    ) {
      this.closeCompletions();
      return;
    }

    if (result.items.length === 0) {
      this.closeCompletions();
      return;
    }

    this.clearHover(false);
    this.completionMenu = {
      items: result.items,
      selectedIndex: 0,
      scrollOffset: 0,
      replaceStartCol: result.replaceStartCol,
      replaceEndCol: result.replaceEndCol,
      line: doc.cursor.line,
      triggerKind: result.triggerKind,
    };
    this.render();
  }

  refreshCompletionsIfOpen() {
    if (!this.completionMenu || !this.activeDoc) return;
    if (this.activeDoc.cursor.line !== this.completionMenu.line) {
      this.closeCompletions();
      return;
    }
    this.scheduleCompletions(false, 40);
  }

  moveCompletionSelection(delta) {
    const menu = this.completionMenu;
    if (!menu || menu.items.length === 0) return;

    const count = menu.items.length;
    menu.selectedIndex = (menu.selectedIndex + delta + count) % count;

    const maxVisible = this.renderer.completionMaxVisible;
    if (menu.selectedIndex < menu.scrollOffset) {
      menu.scrollOffset = menu.selectedIndex;
    } else if (menu.selectedIndex >= menu.scrollOffset + maxVisible) {
      menu.scrollOffset = menu.selectedIndex - maxVisible + 1;
    }
    this.render();
  }

  scrollCompletions(deltaY) {
    const menu = this.completionMenu;
    if (!menu) return;
    const maxOffset = Math.max(
      0,
      menu.items.length - this.renderer.completionMaxVisible,
    );
    const step = deltaY > 0 ? 1 : -1;
    menu.scrollOffset = Math.max(
      0,
      Math.min(maxOffset, menu.scrollOffset + step),
    );
    this.render();
  }

  acceptCompletion(index = null) {
    const menu = this.completionMenu;
    const doc = this.activeDoc;
    if (!menu || !doc) return;

    const idx = index ?? menu.selectedIndex;
    const item = menu.items[idx];
    this.completionMenu = null;
    if (!item) {
      this.render();
      return;
    }

    const lineIdx = doc.cursor.line;
    const startCol = Math.max(0, menu.replaceStartCol - 1);
    const endCol = doc.cursor.col;
    const lineText = doc.lineAt(lineIdx).content;
    const nextChar = lineText[endCol] ?? "";

    let textToInsert = item.insertText;
    let moveCaretBack = 0;

    if (
      (item.kind === "function" || item.kind === "method") &&
      item.detail.startsWith("(") &&
      nextChar !== "("
    ) {
      textToInsert += "()";
      if (!item.detail.startsWith("()")) {
        moveCaretBack = 1;
      }
    }

    if (endCol > startCol) {
      doc.inSelection = true;
      doc.selection = {
        start: { line: lineIdx, col: startCol },
        end: { line: lineIdx, col: endCol },
      };
      doc.setCursor(lineIdx, endCol);
    } else {
      doc.inSelection = false;
    }

    doc.insertText(textToInsert);
    if (moveCaretBack > 0) {
      doc.setCursor(doc.cursor.line, doc.cursor.col - moveCaretBack);
    }

    this.onDocumentChanged(lineIdx);
    this.renderer.ensureVisibleCursor(doc, this.consoleOpen);
    this.resetCaretBlink();
    this.input?.syncCaretBounds?.();
    this.render();
  }

  toggleTutorialMenu(forceState = null, shouldRender = true) {
    const next = forceState !== null ? forceState : !this.tutorialMenuOpen;
    if (next === this.tutorialMenuOpen) return;
    this.tutorialMenuOpen = next;
    if (next) {
      this.closeCompletions(false);
      this.clearHover(false);
    }
    if (shouldRender) this.render();
  }

  openTutorial(lessonId, reset = false) {
    const lesson = QED_TUTORIALS.find((l) => l.id === lessonId);
    if (!lesson) return;

    this.tutorialMenuOpen = false;
    const alreadyOpen = this.documents.has(lesson.id);

    if (!alreadyOpen || reset) {
      const doc = this.openDocument(lesson.id, lesson.content);
      doc.inSelection = false;
      doc.scrollX = 0;
      doc.scrollY = 0;
      doc.setCursor(0, 0);
      this.scheduleSave();
    } else {
      this.switchDocument(lesson.id);
    }

    this.resetCaretBlink();
    this.input?.syncCaretBounds?.();
    this.render();
  }

  scheduleSave(doc = this.activeDoc) {
    if (!doc) return;
    this.dirtyDocs.add(doc);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(async () => {
      this.saveTimer = null;
      const toSave = [...this.dirtyDocs];
      this.dirtyDocs.clear();
      for (const d of toSave) {
        if (!this.documents.has(d.id)) continue;
        await saveDocument({ id: d.id, text: d.getText(), updatedAt: Date.now() });
      }
    }, 300);
  }

  scheduleAnalysis() {
    if (this.analysisTimer) clearTimeout(this.analysisTimer);
    if (this.currentLang !== "QED") {
      this.diagnostics = [];
      return;
    }
    this.analysisTimer = setTimeout(() => {
      this.analysisTimer = null;
      this.analyzeActiveDocument();
      this.render();
    }, 150);
  }

  toggleConsole(forceState = null) {
    this.consoleOpen = forceState !== null ? forceState : !this.consoleOpen;
    if (this.consoleOpen && this.bottomTab === "bytecode") {
      this.refreshBytecode();
    }
    this.renderer.ensureVisibleCursor(this.activeDoc, this.consoleOpen);
    this.render();
  }

  clearConsole() {
    this.consoleOpenLine = false;
    this.consoleLogs = [];
    this.consoleScrollY = 0;
    this.consoleSelection = null;
    this.render();
  }

  logToConsole(text, type = "info", meta = null, shouldRender = true) {
    this.consoleOpenLine = false;
    const lines = String(text).split("\n");
    for (const line of lines) {
      this.consoleLogs.push(
        meta ? { type, text: line, ...meta } : { type, text: line },
      );
    }

    const MAX_LOGS = 2000;
    if (this.consoleLogs.length > MAX_LOGS) {
      this.consoleLogs.splice(0, this.consoleLogs.length - MAX_LOGS);
      this.consoleSelection = null;
    }

    const lineH = this.renderer.consoleLineHeight;
    const visibleH =
      this.renderer.consoleHeight - this.renderer.consoleHeaderHeight - 16;
    this.consoleScrollY = Math.max(
      0,
      this.consoleLogs.length * lineH - visibleH,
    );

    if (shouldRender) this.render();
  }

  appendConsoleStdout(text) {
    if (!text) return;
    const parts = String(text).split("\n");

    if (this.consoleOpenLine && this.consoleLogs.length > 0) {
      this.consoleLogs[this.consoleLogs.length - 1].text += parts[0];
    } else {
      this.consoleLogs.push({ type: "info", text: parts[0] });
    }

    for (let i = 1; i < parts.length - 1; i++) {
      this.consoleLogs.push({ type: "info", text: parts[i] });
    }

    if (parts.length > 1) {
      const trailing = parts[parts.length - 1];
      if (trailing.length > 0) {
        this.consoleLogs.push({ type: "info", text: trailing });
        this.consoleOpenLine = true;
      } else {
        this.consoleOpenLine = false;
      }
    } else {
      this.consoleOpenLine = true;
    }

    const MAX_LOGS = 2000;
    if (this.consoleLogs.length > MAX_LOGS) {
      this.consoleLogs.splice(0, this.consoleLogs.length - MAX_LOGS);
      this.consoleSelection = null;
    }

    const lineH = this.renderer.consoleLineHeight;
    const visibleH =
      this.renderer.consoleHeight - this.renderer.consoleHeaderHeight - 16;
    this.consoleScrollY = Math.max(
      0,
      this.consoleLogs.length * lineH - visibleH,
    );
    this.render();
  }

  clearConsoleSelection(shouldRender = true) {
    const changed = Boolean(this.consoleSelection || this.consoleFocused);
    this.consoleSelection = null;
    this.consoleFocused = false;
    if (changed && shouldRender) this.render();
  }

  getOrderedConsoleSelection() {
    const sel = this.consoleSelection;
    if (!sel) return null;
    const { anchor, focus } = sel;
    if (anchor.line === focus.line && anchor.col === focus.col) return null;
    const forward =
      anchor.line < focus.line ||
      (anchor.line === focus.line && anchor.col <= focus.col);
    return forward
      ? { start: anchor, end: focus }
      : { start: focus, end: anchor };
  }

  getConsoleSelectionText() {
    const ordered = this.getOrderedConsoleSelection();
    if (!ordered) return "";
    const { start, end } = ordered;
    const out = [];
    for (let i = start.line; i <= end.line; i++) {
      const lineText = this.consoleLogs[i]?.text ?? "";
      const from = i === start.line ? start.col : 0;
      const to = i === end.line ? end.col : lineText.length;
      out.push(lineText.slice(from, to));
    }
    return out.join("\n");
  }

  selectConsoleAll() {
    if (this.consoleLogs.length === 0) return;
    const lastIdx = this.consoleLogs.length - 1;
    this.consoleSelection = {
      anchor: { line: 0, col: 0 },
      focus: { line: lastIdx, col: (this.consoleLogs[lastIdx]?.text ?? "").length },
    };
    this.consoleFocused = true;
    this.render();
  }

  selectConsoleWordAt(line, col) {
    const text = this.consoleLogs[line]?.text ?? "";
    if (!text) return;
    const isWord = (ch) => /[a-zA-Z0-9_\u0370-\u03FF]/.test(ch);
    let start = Math.min(col, text.length);
    let end = start;
    if (start > 0 && !isWord(text[start] ?? "") && isWord(text[start - 1])) {
      start--;
      end = start;
    }
    if (isWord(text[start] ?? "")) {
      while (start > 0 && isWord(text[start - 1])) start--;
      while (end < text.length && isWord(text[end])) end++;
    } else if (start < text.length) {
      end = start + 1;
    }
    this.consoleSelection = {
      anchor: { line, col: start },
      focus: { line, col: end },
    };
    this.consoleFocused = true;
    this.render();
  }

  selectConsoleLineAt(line) {
    const text = this.consoleLogs[line]?.text ?? "";
    this.consoleSelection = {
      anchor: { line, col: 0 },
      focus: { line, col: text.length },
    };
    this.consoleFocused = true;
    this.render();
  }

  flashSaveStatus(label) {
    this.saveStatus = label;
    if (this.saveStatusTimer) clearTimeout(this.saveStatusTimer);
    this.saveStatusTimer = setTimeout(() => {
      this.saveStatus = null;
      this.saveStatusTimer = null;
      this.render();
    }, 1800);
    this.render();
  }

  async saveActiveFileToDisk(saveAs = false) {
    const doc = this.activeDoc;
    if (!doc) return;

    const text = doc.getText();
    // Fire IndexedDB persistence without yielding before the user-gesture file picker
    const idbSave = saveDocument({ id: doc.id, text, updatedAt: Date.now() });

    if (typeof window.showSaveFilePicker === "function") {
      try {
        let handle = saveAs ? null : this.fileHandles.get(doc);
        if (!handle) {
          handle = await window.showSaveFilePicker({
            suggestedName: doc.id,
            types: [
              {
                description: "QED / Text files",
                accept: { "text/plain": [".qed", ".txt"] },
              },
            ],
          });
          this.fileHandles.set(doc, handle);
        }
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        await idbSave;
        this.flashSaveStatus(`Saved ${handle.name}`);
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
        this.fileHandles.delete(doc);
      }
    }

    await idbSave;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = doc.id;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.flashSaveStatus(`Downloaded ${doc.id}`);
  }

  jumpToLocation(file, line, column) {
    if (file && this.documents.has(file) && this.activeDoc?.id !== file) {
      this.switchDocument(file);
    }
    const doc = this.activeDoc;
    if (!doc) return;
    doc.inSelection = false;
    doc.setCursor(Math.max(0, line - 1), Math.max(0, column - 1));
    this.resetCaretBlink();
    this.renderer.ensureVisibleCursor(doc, this.consoleOpen);
    this.render();
  }

  stopExecution(silent = false) {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.isRunning) {
      this.isRunning = false;
      if (!silent) {
        this.logToConsole("Execution stopped by user.", "warn");
      }
      this.render();
    }
  }

  setBottomTab(tab) {
    if (tab !== "console") this.clearConsoleSelection(false);
    this.bottomTab = tab;
    if (tab === "bytecode") {
      this.refreshBytecode();
    }
    this.render();
  }

  runActiveDocument() {
    if (this.isRunning) {
      this.stopExecution();
      return;
    }

    this.bottomTab = "console";
    this.toggleConsole(true);
    const file = this.activeDoc.id;
    const lang = this.currentLang || "TXT";
    const time = new Date().toLocaleTimeString();

    this.logToConsole(`[${time}] Running "${file}"...`, "info");

    if (lang !== "QED") {
      this.logToConsole(
        `Error: Language "${lang}" is not supported by the interpreter yet.`,
        "error",
      );
      return;
    }

    const files = {};
    for (const [id, doc] of this.documents.entries()) {
      files[id] = doc.getText();
    }

    this.isRunning = true;
    this.render();

    this.plotSeries = [];

    this.diagnostics = [];
    const worker = new Worker(new URL("./qed-worker.js", import.meta.url), {
      type: "module",
    });
    this.worker = worker;

    const finish = () => {
      this.consoleOpenLine = false;
      if (this.worker === worker) {
        this.worker = null;
        this.isRunning = false;
      }
      worker.terminate();
      this.render();
    };

    worker.onmessage = (e) => {
      if (this.worker !== worker) return;
      const msg = e.data;

      switch (msg.type) {
        case "stdout":
          this.appendConsoleStdout(msg.text);
          break;

        case "file_write":
          this.applyWrittenFile(msg.path, msg.content);
          break;

        case "diagnostics":
          this.diagnostics = msg.diagnostics;
          for (const d of msg.diagnostics) {
            const targetFile = d.file ?? file;
            this.logToConsole(
              `[${d.phase}] ${targetFile}:${d.line}:${d.column} - ${d.message}`,
              "error",
              { file: targetFile, line: d.line, column: d.column },
              false,
            );
          }
          finish();
          break;

        case "runtime_error": {
          const d = msg.diagnostic;
          this.diagnostics = [d];
          this.logToConsole(
            `[runtime] ${file}:${d.line}:${d.column} - ${d.message}`,
            "error",
            { file, line: d.line, column: d.column },
          );
          finish();
          break;
        }

        case "internal_error":
          this.logToConsole(`Internal VM error: ${msg.message}`, "error");
          finish();
          break;

        case "done":
          this.logToConsole(
            `Execution finished in ${msg.durationMs} ms.`,
            "success",
          );
          finish();
          break;

        case "plot":
          if (msg.command.action === "clear") {
            this.plotSeries = [];
            this.plotView = null;
          } else if (msg.command.action === "add") {
            this.plotSeries.push(msg.command.series);
            this.bottomTab = "plot";
            this.consoleOpen = true;
          }
          this.render();
          break;
      }
    };

    worker.onerror = (err) => {
      if (this.worker !== worker) return;
      console.error("QED worker error:", err);

      const detail = err?.message
        ? `${err.message}${err.filename ? ` (${err.filename}:${err.lineno})` : ""}`
        : "Failed to load or link qed-worker.js (try Ctrl+Shift+R or check DevTools Console/Network).";

      this.logToConsole(`Worker error: ${detail}`, "error");
      finish();
    };

    worker.postMessage({ entryFile: file, files });
  }

  applyWrittenFile(filePath, content) {
    const id = String(filePath).trim().replace(/^\.\//, "");
    if (!id) return;

    let doc = this.documents.get(id);
    const isNew = !doc;

    if (isNew) {
      doc = new TextDocument(id, content);
      this.documents.set(id, doc);
    } else {
      doc.history.record(doc.getStateSnapshot(), false);
      doc.setText(content);
      doc.inSelection = false;
      doc.setCursor(doc.cursor.line, doc.cursor.col);
      if (doc === this.activeDoc) {
        this.syncMetadataAndStates(0);
      }
    }

    saveDocument({
      id,
      text: doc.getText(),
      updatedAt: Date.now(),
    });

    if (isNew) {
      this.logToConsole(
        `Created file "${id}" (click to open).`,
        "info",
        { file: id, line: 1, column: 1 },
        false,
      );
    }

    if (doc === this.activeDoc || id.endsWith(".qed")) {
      this.analyzeActiveDocument();
    }

    this.render();
  }

  resetPlotView() {
    this.plotView = null;
    this.render();
  }

  panPlot(dxPx, dyPx) {
    const rect = this.renderer.plotRect;
    const bounds = this.plotView ?? this.renderer.lastPlotBounds;
    if (!rect || !bounds) return;

    const dxWorld = -(dxPx / rect.w) * (bounds.maxX - bounds.minX);
    const dyWorld = (dyPx / rect.h) * (bounds.maxY - bounds.minY);

    this.plotView = {
      minX: bounds.minX + dxWorld,
      maxX: bounds.maxX + dxWorld,
      minY: bounds.minY + dyWorld,
      maxY: bounds.maxY + dyWorld,
    };
    this.render();
  }

  zoomPlot(deltaY, mouseX, mouseY) {
    const rect = this.renderer.plotRect;
    const bounds = this.plotView ?? this.renderer.lastPlotBounds;
    if (!rect || !bounds) return;

    const factor = deltaY > 0 ? 1.15 : 1 / 1.15;
    const tx = Math.max(0, Math.min(1, (mouseX - rect.x) / rect.w));
    const ty = Math.max(0, Math.min(1, 1 - (mouseY - rect.y) / rect.h));

    const anchorX = bounds.minX + tx * (bounds.maxX - bounds.minX);
    const anchorY = bounds.minY + ty * (bounds.maxY - bounds.minY);
    const newW = (bounds.maxX - bounds.minX) * factor;
    const newH = (bounds.maxY - bounds.minY) * factor;

    // Guard against extreme zoom limits
    if (newW < 1e-12 || newW > 1e12 || newH < 1e-12 || newH > 1e12) return;

    this.plotView = {
      minX: anchorX - tx * newW,
      maxX: anchorX + (1 - tx) * newW,
      minY: anchorY - ty * newH,
      maxY: anchorY + (1 - ty) * newH,
    };
    this.render();
  }

  exportPlotPNG() {
    this.renderer.exportPlotPNG(this.theme, this.plotSeries, this.plotView);
  }

  copy(e) {
    const consoleText = this.getConsoleSelectionText();
    if (consoleText) {
      e.preventDefault();
      e.clipboardData.setData("text/plain", consoleText);
      return;
    }
    const doc = this.targetDoc;
    const text = doc.getSelectionText();
    if (!text) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", text);
  }

  cut(e) {
    if (this.getConsoleSelectionText()) return;
    const doc = this.targetDoc;
    if (!doc.inSelection) return;
    this.copy(e);
    const startLine = doc.getOrderedSelection().start.line;
    doc.history.record(doc.getStateSnapshot(), false);
    if (doc.deleteSelection()) {
      this.resetCaretBlink();
      if (!this.renamingTabId) {
        this.onDocumentChanged(startLine);
        this.renderer.ensureVisibleCursor(doc, this.consoleOpen);
        this.input?.syncCaretBounds?.();
      }
      this.render();
    }
  }

  paste(e) {
    const rawText = e.clipboardData?.getData("text/plain");
    if (!rawText) return;
    e.preventDefault();
    this.insertText(rawText);
  }

  setDpr(dpr) {
    this.renderer.setDpr(dpr);
  }

  resetCaretBlink() {
    this.caretVisible = true;
    this.skipCaretChange = true;
  }

  toggleCaret() {
    if (!this.skipCaretChange) {
      this.caretVisible = !this.caretVisible;
    } else {
      this.skipCaretChange = false;
    }
    this.render();
  }

  render() {
    if (!this.activeDoc || this._rafId) return;
    this._rafId = requestAnimationFrame(() => {
      this._rafId = 0;
      this._renderNow();
    });
  }

  _renderNow() {
    if (!this.activeDoc) return;
    this.renderer.render(
      this.activeDoc,
      this.documents,
      this.highlighter,
      this.theme,
      this.caretVisible,
      this.mousePos,
      {
        renamingTabId: this.renamingTabId,
        renameDoc: this.renameDoc,
        bottomTab: this.bottomTab,
        plotSeries: this.plotSeries,
        plotView: this.plotView,
        consoleOpen: this.consoleOpen,
        consoleLogs: this.consoleLogs,
        consoleScrollY: this.consoleScrollY,
        consoleSelection: this.getOrderedConsoleSelection(),
        bytecodeLines: this.bytecodeLines,
        bytecodeScrollY: this.bytecodeScrollY,
        bytecodeStale: this.bytecodeStale,
        saveStatus: this.saveStatus,
        resizingConsole: Boolean(this.input?.resizingConsole),
        diagnostics: this.diagnostics,
        isRunning: this.isRunning,
        compositionText: this.compositionText,
        hoverInfo: this.hoverInfo,
        ctrlHoverTarget: this.ctrlHoverTarget,
        completionMenu: this.completionMenu,
        tutorialMenuOpen: this.tutorialMenuOpen,
        tutorials: QED_TUTORIALS,
      },
    );
  }
}
