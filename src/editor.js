import { TextDocument } from "./model/document.js";
import { Renderer } from "./view/renderer.js";
import { Theme } from "./view/theme.js";
import { InputController } from "./controller/input.js";
import { initHighlighter } from "./highlighters/index.js";
import { saveDocument, deleteDocument } from "./storage.js";
import { analyze } from "./qed/core/analyzer.js";
import { tokenize } from "./qed/core/lexer.js";
import { Parser } from "./qed/core/parser.js";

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

    this.diagnostics = [];
    this.analysisTimer = null;

    this.worker = null;
    this.isRunning = false;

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
    const doc = this.documents.get(id);
    if (!doc) return;
    if (this.renamingTabId && this.renamingTabId !== id) {
      this.finishRenameTab(true);
    }
    this.activeDoc = doc;
    this.syncMetadataAndStates(0);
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

  insertText(text) {
    const doc = this.targetDoc;
    if (!doc || !text) return;

    const isRenaming = Boolean(this.renamingTabId);
    const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const editLine = doc.inSelection
      ? doc.getOrderedSelection().start.line
      : doc.cursor.line;

    if (isRenaming) {
      const clean = normalized.replace(/\n/g, "");
      if (!clean) return;
      doc.insertText(clean);
    } else {
      doc.insertText(normalized);
      this.onDocumentChanged(editLine);
      this.renderer.ensureVisibleCursor(doc, this.consoleOpen);
    }

    this.resetCaretBlink();
    this.input?.syncCaretBounds?.();
    this.render();
  }

  createModuleLoader() {
    return (importPath) => {
      const doc =
        this.documents.get(importPath) ??
        this.documents.get(`${importPath}.qed`);
      if (!doc) return undefined;
      return new Parser(tokenize(doc.getText())).parseProgram();
    };
  }

  startRenameTab(id) {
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
      } else {
        updatedMap.set(key, doc);
      }
    }
    this.documents = updatedMap;

    this.syncMetadataAndStates(0);
    this.analyzeActiveDocument();
    this.render();

    await deleteDocument(oldId);
    this.scheduleSave();
  }

  analyzeActiveDocument() {
    if (!this.activeDoc || this.currentLang !== "QED") {
      this.diagnostics = [];
      return null;
    }
    const result = analyze(this.activeDoc.getText(), {
      file: this.activeDoc.id,
      moduleLoader: this.createModuleLoader(),
    });
    this.diagnostics = result.diagnostics;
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

  scheduleSave() {
    const docToSave = this.activeDoc;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(async () => {
      this.saveTimer = null;
      await saveDocument({
        id: docToSave.id,
        text: docToSave.getText(),
        updatedAt: Date.now(),
      });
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
    this.renderer.ensureVisibleCursor(this.activeDoc, this.consoleOpen);
    this.render();
  }

  clearConsole() {
    this.consoleOpenLine = false;
    this.consoleLogs = [];
    this.consoleScrollY = 0;
    this.render();
  }

  logToConsole(text, type = "info", meta = null, shouldRender = null) {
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

  runActiveDocument() {
    if (this.isRunning) {
      this.stopExecution();
      return;
    }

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
      }
    };

    worker.onerror = (err) => {
      if (this.worker !== worker) return;
      this.logToConsole(`Worker error: ${err.message}`, "error");
      finish();
    };

    worker.postMessage({ entryFile: file, files });
  }

  copy(e) {
    const doc = this.targetDoc;
    const text = doc.getSelectionText();
    if (!text) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", text);
  }

  cut(e) {
    const doc = this.targetDoc;
    if (!doc.inSelection) return;
    this.copy(e);
    const startLine = doc.getOrderedSelection().start.line;
    doc.history.record(doc.getStateSnapshot(), false);
    if (doc.deleteSelection()) {
      this.resetCaretBlink();
      if (!this.renamingTabId) {
        this.onDocumentChanged(startLine);
        this.renderer.ensureVisibleCursor(doc);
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
        consoleOpen: this.consoleOpen,
        consoleLogs: this.consoleLogs,
        consoleScrollY: this.consoleScrollY,
        resizingConsole: Boolean(this.input?.resizingConsole),
        diagnostics: this.diagnostics,
        isRunning: this.isRunning,
        compositionText: this.compositionText,
      },
    );
  }
}
