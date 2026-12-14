const MODIFIER_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "AltGraph",
  "Meta",
  "CapsLock",
  "NumLock",
]);

const DEAD_KEY_COMBOS = {
  "¨": {
    a: "ä",
    e: "ë",
    i: "ï",
    o: "ö",
    u: "ü",
    y: "ÿ",
    A: "Ä",
    E: "Ë",
    I: "Ï",
    O: "Ö",
    U: "Ü",
    Y: "Ÿ",
  },
  "^": {
    a: "â",
    e: "ê",
    i: "î",
    o: "ô",
    u: "û",
    A: "Â",
    E: "Ê",
    I: "Î",
    O: "Ô",
    U: "Û",
  },
  "`": {
    a: "à",
    e: "è",
    i: "ì",
    o: "ò",
    u: "ù",
    A: "À",
    E: "È",
    I: "Ì",
    O: "Ò",
    U: "Ù",
  },
  "´": {
    a: "á",
    e: "é",
    i: "í",
    o: "ó",
    u: "ú",
    y: "ý",
    c: "ć",
    A: "Á",
    E: "É",
    I: "Í",
    O: "Ó",
    U: "Ú",
    Y: "Ý",
    C: "Ć",
  },
  "~": {
    a: "ã",
    n: "ñ",
    o: "õ",
    A: "Ã",
    N: "Ñ",
    O: "Õ",
  },
};

function resolveDeadAccent(e) {
  const altGr = e.getModifierState("AltGraph") || (e.ctrlKey && e.altKey);
  switch (e.code) {
    // Swiss QWERTZ (ch / ch-fr / ch-de)
    case "Equal":
      return altGr ? "~" : e.shiftKey ? "`" : "^";
    case "BracketRight":
      return "¨";
    case "Minus":
      return altGr ? "´" : null;
    // French AZERTY / US-International fallbacks
    case "BracketLeft":
      return e.shiftKey ? "¨" : "^";
    case "Backquote":
      return e.shiftKey ? "~" : "`";
    case "Quote":
      return e.shiftKey ? "¨" : "´";
    case "Digit2":
      return altGr ? "~" : null;
    case "Digit6":
      return e.shiftKey ? "^" : null;
    case "Digit7":
      return altGr ? "`" : null;
    default:
      return null;
  }
}

export class InputController {
  constructor(editor, canvas) {
    this.editor = editor;
    this.canvas = canvas;
    this.lastClick = 0;
    this.nbClick = 0;
    this.draggingText = false;
    this.draggingRename = false;
    this.resizingConsole = false;
    this.panningPlot = false;
    this.lastPanPos = null;
    this.selectingConsole = false;
    this.pendingConsoleError = null;
    this.consoleDragOrigin = null;

    this._bindEvents();
    this._initCanvasInput();
  }

  _bindEvents() {
    window.addEventListener("paste", (e) => this.editor.paste(e));
    window.addEventListener("copy", (e) => this.editor.copy(e));
    window.addEventListener("cut", (e) => this.editor.cut(e));

    this.canvas.addEventListener("mousedown", (e) => this.onMouseDown(e));
    this.canvas.addEventListener("click", (e) => this.onMouseClick(e));
    this.canvas.addEventListener("mousemove", (e) => this.onMouseMove(e));
    this.canvas.addEventListener("wheel", (e) => this.onWheel(e), {
      passive: false,
    });
    window.addEventListener("mouseup", () => {
      this.draggingText = false;
      this.draggingRename = false;
      if (this.resizingConsole) {
        this.resizingConsole = false;
        this.editor.render();
      }
      if (this.panningPlot) {
        this.panningPlot = false;
        this.lastPanPos = null;
        return;
      }
      if (this.selectingConsole) {
        this.selectingConsole = false;
        if (
          this.pendingConsoleError &&
          !this.editor.getOrderedConsoleSelection()
        ) {
          const err = this.pendingConsoleError;
          this.editor.jumpToLocation(err.file, err.line, err.column);
        }
        this.pendingConsoleError = null;
        this.consoleDragOrigin = null;
        return;
      }
    });
    this.canvas.addEventListener("mouseleave", () => {
      this.editor.mousePos = null;
      this.editor.clearHover(false);
      this.editor.render();
      this.editor.updateCtrlHover(null, null, false);
    });

    window.addEventListener("keydown", (e) => {
      if (
        (e.key === "Control" || e.key === "Meta") &&
        !e.altKey &&
        this.editor.mousePos
      ) {
        this.editor.updateCtrlHover(
          this.editor.mousePos.x,
          this.editor.mousePos.y,
          true,
        );
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.key === "Control" || e.key === "Meta") {
        this.editor.updateCtrlHover(null, null, false);
      }
    });
  }

  _initCanvasInput() {
    this.isComposing = false;
    this.useEditContext = "EditContext" in window;

    this.canvas.tabIndex = 0;
    this.canvas.style.outline = "none";

    this.pendingDeadKey = null;

    if (this.useEditContext) {
      const ec = new EditContext();
      this.canvas.editContext = ec;
      this.editContext = ec;

      const flushEditContext = () => {
        const text = ec.text;
        if (text.length > 0) {
          ec.updateText(0, text.length, "");
          ec.updateSelection(0, 0);
        }
        return text;
      };

      ec.addEventListener("compositionstart", () => {
        this.isComposing = true;
        this.editor.setCompositionText("");
      });

      ec.addEventListener("textupdate", () => {
        if (this.isComposing) {
          this.editor.setCompositionText(ec.text);
          return;
        }
        const text = flushEditContext();
        if (text) {
          this.editor.insertText(text);
        }
      });

      ec.addEventListener("compositionend", () => {
        this.isComposing = false;
        const text = flushEditContext();
        this.editor.setCompositionText("");
        if (text) {
          this.editor.insertText(text);
        }
      });

      window.addEventListener("resize", () => this.syncCaretBounds());
    }

    this.canvas.addEventListener("keydown", (e) => this.onKeyDown(e));
    this.canvas.addEventListener("blur", () => {
      this.pendingDeadKey = null;
      this.editor.setCompositionText("");
      this.editor.closeCompletions(false);
      this.editor.clearHover(false);
      this.editor.toggleTutorialMenu(false, false);
      this.editor.updateCtrlHover(null, null, false);
      this.editor.render();
    });
    this.canvas.focus();
    this.syncCaretBounds();
  }

  syncCaretBounds() {
    if (!this.editContext || !this.editor.activeDoc) return;
    const doc = this.editor.activeDoc;
    const r = this.editor.renderer;
    const rect = this.canvas.getBoundingClientRect();

    this.editContext.updateControlBounds(rect);

    const caretX =
      rect.left + r.paddingWidth + doc.cursor.col * r.charWidth - doc.scrollX;
    const caretY =
      rect.top +
      r.topBarHeight +
      r.paddingHeight +
      doc.cursor.line * r.lineHeight -
      doc.scrollY;

    this.editContext.updateSelectionBounds(
      new DOMRect(caretX, caretY, 1, r.lineHeight),
    );
  }

  onMouseDown(e) {
    this.canvas.focus();

    if (this.pendingDeadKey) {
      this.pendingDeadKey = null;
      this.editor.setCompositionText("");
    }

    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const shift = e.shiftKey;

    const hit = this.editor.renderer.hitTestUI(x, y, this.editor.consoleOpen);
    if (hit) {
      this.draggingText = false;
      this.draggingRename = false;
      this.resizingConsole = false;
      this.panningPlot = false;
      this.selectingConsole = false;
      this.pendingConsoleError = null;

      if (hit.type === "completion_item") {
        this.editor.acceptCompletion(hit.index);
        this.syncCaretBounds();
        return;
      }
      if (hit.type === "completion_popup") {
        return;
      }
      if (hit.type === "tutorial_reset") {
        this.editor.openTutorial(hit.id, true);
        return;
      }
      if (hit.type === "tutorial_item") {
        this.editor.openTutorial(hit.id, false);
        return;
      }
      if (hit.type === "tutorial_popup") {
        return;
      }
      if (hit.type === "toggle_tutorial") {
        this.editor.toggleTutorialMenu();
        return;
      }

      this.editor.closeCompletions(false);
      this.editor.clearHover(false);
      this.editor.toggleTutorialMenu(false, false);

      if (hit.type === "bottom_tab_console") {
        this.editor.setBottomTab("console");
        return;
      }
      if (hit.type === "bottom_tab_plot") {
        this.editor.setBottomTab("plot");
        return;
      }
      if (hit.type === "bottom_tab_bytecode") {
        this.editor.setBottomTab("bytecode");
        return;
      }
      if (hit.type === "bytecode_line") {
        this.editor.jumpToLocation(this.editor.activeDoc?.id, hit.line, hit.column);
        this.syncCaretBounds();
        return;
      }
      if (hit.type === "export_plot") {
        this.editor.exportPlotPNG();
        return;
      }
      if (hit.type === "reset_plot") {
        this.editor.resetPlotView();
        return;
      }

      if (hit.type === "resize_console") {
        this.resizingConsole = true;
        this.editor.render();
        return;
      } else if (hit.type === "tab") {
        if (this.editor.renamingTabId === hit.id && this.editor.renameDoc) {
          this.draggingRename = true;
          const rDoc = this.editor.renameDoc;
          const col = this.editor.renderer.posFromRenameInput(x, rDoc);
          const prevCol = rDoc.cursor.col;
          rDoc.setCursor(0, col);
          rDoc.selectToCursor(shift, 0, prevCol);
          this.editor.resetCaretBlink();
          this.editor.render();
          return;
        }
        if (this.editor.renamingTabId && this.editor.renamingTabId !== hit.id) {
          this.editor.finishRenameTab(true);
        }
        this.editor.switchDocument(hit.id);
      } else {
        if (this.editor.renamingTabId) {
          this.editor.finishRenameTab(true);
        }
        if (hit.type === "close_tab") {
          this.editor.closeDocument(hit.id);
        } else if (hit.type === "new_tab") {
          this.editor.createNewTab();
        } else if (hit.type === "run") {
          this.editor.runActiveDocument();
        } else if (hit.type === "stop") {
          this.editor.stopExecution();
        } else if (
          hit.type === "toggle_console" ||
          hit.type === "close_console"
        ) {
          this.editor.toggleConsole();
        } else if (hit.type === "clear_console") {
          this.editor.clearConsole();
        } else if (
          hit.type === "console_error" ||
          hit.type === "console_body"
        ) {
          if (this.editor.bottomTab === "plot") {
            const pr = this.editor.renderer.plotRect;
            if (
              pr &&
              x >= pr.x &&
              x <= pr.x + pr.w &&
              y >= pr.y &&
              y <= pr.y + pr.h
            ) {
              this.panningPlot = true;
              this.lastPanPos = { x, y };
            }
          } else if (this.editor.bottomTab === "console") {
            const canvasH = this.canvas.height / this.editor.renderer.dpr;
            const bodyTop =
              canvasH -
              this.editor.renderer.consoleHeight +
              this.editor.renderer.consoleHeaderHeight;
            if (y >= bodyTop) {
              const pos = this.editor.renderer.posFromConsoleMouse(
                x,
                y,
                this.editor.consoleLogs,
                this.editor.consoleScrollY,
              );
              if (pos) {
                this.selectingConsole = true;
                this.pendingConsoleError =
                  hit.type === "console_error" ? hit : null;
                this.consoleDragOrigin = { x, y };
                this.editor.consoleFocused = true;
                this.editor.consoleSelection =
                  shift && this.editor.consoleSelection
                    ? {
                      anchor: this.editor.consoleSelection.anchor,
                      focus: pos,
                    }
                    : { anchor: pos, focus: pos };
                this.editor.render();
              }
            }
          }
        }
      }
      this.syncCaretBounds();
      return;
    }

    this.editor.closeCompletions(false);
    this.editor.clearHover(false);
    this.editor.toggleTutorialMenu(false, false);

    this.editor.clearConsoleSelection(false);

    if (this.editor.renamingTabId) {
      this.editor.finishRenameTab(true);
    }

    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.button === 0) {
      if (this.editor.goToDefinitionAt(x, y)) {
        e.preventDefault();
        this.syncCaretBounds();
        return;
      }
    }

    this.draggingText = true;
    this.draggingRename = false;
    const doc = this.editor.activeDoc;

    this.editor.resetCaretBlink();
    const pos = this.editor.renderer.posFromMouseEvent(e, doc);
    const { line, col } = doc.cursor;

    doc.setCursor(pos.line, pos.col);
    doc.selectToCursor(shift, line, col);

    this.editor.renderer.ensureVisibleCursor(doc, this.editor.consoleOpen);
    this.syncCaretBounds();
    this.editor.render();
  }

  onMouseClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = Date.now();
    const renderer = this.editor.renderer;

    if (y <= renderer.topBarHeight) {
      const hit = renderer.hitTestUI(x, y, this.editor.consoleOpen);
      if (hit && hit.type === "tab") {
        if (now - this.lastClick < 350) {
          if (this.editor.renamingTabId === hit.id && this.editor.renameDoc) {
            this.editor.renameDoc.selectWordAt(
              0,
              this.editor.renameDoc.cursor.col,
            );
            this.editor.render();
          } else {
            this.editor.startRenameTab(hit.id);
          }
          this.nbClick = 0;
        } else {
          this.nbClick = 1;
        }
        this.lastClick = now;
      }
      return;
    }

    const canvasH = this.canvas.height / renderer.dpr;
    if (this.editor.consoleOpen && y >= canvasH - renderer.consoleHeight) {
      const bodyTop =
        canvasH - renderer.consoleHeight + renderer.consoleHeaderHeight;
      if (this.editor.bottomTab === "console" && y >= bodyTop) {
        const pos = renderer.posFromConsoleMouse(
          x,
          y,
          this.editor.consoleLogs,
          this.editor.consoleScrollY,
        );
        if (pos) {
          if (now - this.lastClick < 300) {
            this.nbClick++;
            if (this.nbClick === 2) {
              this.editor.selectConsoleWordAt(pos.line, pos.col);
            } else if (this.nbClick >= 3) {
              this.editor.selectConsoleLineAt(pos.line);
              this.nbClick = 3;
            }
          } else {
            this.nbClick = 1;
          }
          this.lastClick = now;
        }
      }
      return;
    }

    const doc = this.editor.activeDoc;
    if (now - this.lastClick < 250) {
      this.nbClick++;
      if (this.nbClick === 2) {
        doc.selectWordAt(doc.cursor.line, doc.cursor.col);
      } else if (this.nbClick >= 3) {
        doc.selectLineAt(doc.cursor.line);
        this.nbClick = 3;
      }
    } else {
      this.nbClick = 1;
    }

    this.lastClick = now;
    this.syncCaretBounds();
    this.editor.render();
  }

  onMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.editor.mousePos = { x, y };
    this.editor.render();

    if (this.panningPlot && this.lastPanPos) {
      this.editor.panPlot(x - this.lastPanPos.x, y - this.lastPanPos.y);
      this.lastPanPos = { x, y };
      return;
    }
    if (this.selectingConsole && e.buttons === 1) {
      e.preventDefault();
      if (
        this.consoleDragOrigin &&
        Math.hypot(x - this.consoleDragOrigin.x, y - this.consoleDragOrigin.y) >
        4
      ) {
        this.pendingConsoleError = null;
      }
      const pos = this.editor.renderer.posFromConsoleMouse(
        x,
        y,
        this.editor.consoleLogs,
        this.editor.consoleScrollY,
      );
      if (pos && this.editor.consoleSelection) {
        this.editor.consoleSelection.focus = pos;
        this.editor.render();
      }
      return;
    }
    if (e.buttons === 1 && this.resizingConsole) {
      e.preventDefault();
      const renderer = this.editor.renderer;
      const canvasH = this.canvas.height / renderer.dpr;
      renderer.setConsoleHeight(canvasH - y);

      const lineH = renderer.consoleLineHeight;
      const visibleH =
        renderer.consoleHeight - renderer.consoleHeaderHeight - 16;
      const maxScroll = Math.max(
        0,
        this.editor.consoleLogs.length * lineH - visibleH,
      );
      this.editor.consoleScrollY = Math.min(
        this.editor.consoleScrollY,
        maxScroll,
      );
      const maxBcScroll = Math.max(
        0,
        (this.editor.bytecodeLines?.length ?? 0) * lineH - visibleH,
      );
      this.editor.bytecodeScrollY = Math.min(
        this.editor.bytecodeScrollY,
        maxBcScroll,
      );

      renderer.ensureVisibleCursor(
        this.editor.activeDoc,
        this.editor.consoleOpen,
      );
      this.editor.render();
      return;
    } else if (
      e.buttons === 1 &&
      this.draggingRename &&
      this.editor.renameDoc
    ) {
      e.preventDefault();
      const rDoc = this.editor.renameDoc;
      const col = this.editor.renderer.posFromRenameInput(x, rDoc);
      const prevCol = rDoc.cursor.col;
      rDoc.setCursor(0, col);
      rDoc.selectToCursor(true, 0, prevCol);
      this.editor.resetCaretBlink();
      this.editor.render();
      return;
    }

    if (e.buttons !== 1 || !this.draggingText) {
      const ctrlOnly = (e.ctrlKey || e.metaKey) && !e.altKey;
      this.editor.updateCtrlHover(x, y, ctrlOnly);
      this.editor.scheduleHover(x, y);
      this.editor.render();
      return;
    }

    e.preventDefault();
    const doc = this.editor.activeDoc;
    this.editor.resetCaretBlink();

    const pos = this.editor.renderer.posFromMouseEvent(e, doc);
    const { line, col } = doc.cursor;

    doc.setCursor(pos.line, pos.col);
    doc.selectToCursor(true, line, col);

    this.editor.renderer.ensureVisibleCursor(doc, this.editor.consoleOpen);
    this.syncCaretBounds();
    this.editor.render();
  }

  onWheel(e) {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const x = e.clientX - rect.left;
    const ctrl = e.ctrlKey || e.metaKey;
    const renderer = this.editor.renderer;
    const canvasH = this.canvas.height / renderer.dpr;

    this.editor.clearHover(false);
    const box = this.editor.renderer.completionBoxRect;
    if (
      this.editor.completionMenu &&
      box &&
      x >= box.x &&
      x <= box.x + box.w &&
      y >= box.y &&
      y <= box.y + box.h
    ) {
      this.editor.scrollCompletions(e.deltaY);
      return;
    }
    this.editor.closeCompletions(false);
    this.editor.toggleTutorialMenu(false, false);

    const pr = this.editor.renderer.plotRect;
    if (
      this.editor.consoleOpen &&
      this.editor.bottomTab === "plot" &&
      pr &&
      x >= pr.x &&
      x <= pr.x + pr.w &&
      y >= pr.y &&
      y <= pr.y + pr.h
    ) {
      e.preventDefault();
      this.editor.zoomPlot(e.deltaY, x, y);
      return;
    }

    if (this.editor.consoleOpen && y >= canvasH - renderer.consoleHeight) {
      if (ctrl) {
        renderer.zoomConsole(e.deltaY);
      } else if (this.editor.bottomTab === "bytecode") {
        const lineH = renderer.consoleLineHeight;
        const visibleH = renderer.consoleHeight - renderer.consoleHeaderHeight - 16;
        const maxScroll = Math.max(0, (this.editor.bytecodeLines?.length ?? 0) * lineH - visibleH);
        this.editor.bytecodeScrollY = Math.max(
          0,
          Math.min(maxScroll, this.editor.bytecodeScrollY + e.deltaY),
        );
      } else if (this.editor.bottomTab === "console") {
        const lineH = renderer.consoleLineHeight;
        const visibleH =
          renderer.consoleHeight - renderer.consoleHeaderHeight - 16;
        const maxScroll = Math.max(
          0,
          this.editor.consoleLogs.length * lineH - visibleH,
        );
        this.editor.consoleScrollY = Math.max(
          0,
          Math.min(maxScroll, this.editor.consoleScrollY + e.deltaY),
        );
      }
      this.editor.render();
      return;
    }

    const doc = this.editor.activeDoc;
    if (!ctrl) {
      const maxScrollY = Math.max(
        0,
        (doc.getNbLines() - 1) * renderer.lineHeight,
      );
      doc.scrollY = Math.max(0, Math.min(maxScrollY, doc.scrollY + e.deltaY));
      if (e.deltaX) {
        doc.scrollX = Math.max(0, doc.scrollX + e.deltaX);
      }
    } else {
      renderer.zoom(e.deltaY);
    }

    this.syncCaretBounds();
    this.editor.render();
  }

  onKeyDown(e) {
    if (this.isComposing || e.isComposing || e.key === "Process") {
      return;
    }

    // Pure-canvas dead-key combiner (for Firefox / Zen on Wayland where EditContext is absent)
    if (!this.useEditContext) {
      if (e.key === "Dead") {
        e.preventDefault();
        const accent = resolveDeadAccent(e);
        if (!accent) return;

        if (this.pendingDeadKey) {
          const prev = this.pendingDeadKey;
          if (prev === accent) {
            // Double-tap (e.g. ^ ^ or ~ ~) commits the accent itself
            this.pendingDeadKey = null;
            this.editor.setCompositionText("");
            this.editor.insertText(prev);
          } else {
            this.editor.insertText(prev);
            this.pendingDeadKey = accent;
            this.editor.setCompositionText(accent);
          }
        } else {
          this.pendingDeadKey = accent;
          this.editor.setCompositionText(accent);
        }
        return;
      }

      if (this.pendingDeadKey) {
        // Don't cancel on Shift/AltGraph (needed for Shift+0 -> '=' to type '~=')
        if (MODIFIER_KEYS.has(e.key)) return;

        const dead = this.pendingDeadKey;
        this.pendingDeadKey = null;
        this.editor.setCompositionText("");

        if (e.key === "Escape" || e.key === "Backspace") {
          e.preventDefault();
          return;
        }

        const isFunctionKey = /^F\d+$/.test(e.key);
        const isPrintable =
          !isFunctionKey &&
          (e.key.length === 1 ||
            (e.key.length === 2 && !/^[A-Za-z]{2}$/.test(e.key)));

        if (isPrintable && !e.metaKey && (!e.ctrlKey || e.altKey)) {
          e.preventDefault();
          const combo = DEAD_KEY_COMBOS[dead]?.[e.key];
          if (combo) {
            this.editor.insertText(combo);
          } else if (e.key === " " || e.key === dead) {
            this.editor.insertText(dead);
          } else if (e.key.startsWith(dead) || e.key.charCodeAt(0) > 127) {
            // Guard in case X11/Windows already composed the second key
            this.editor.insertText(e.key);
          } else {
            this.editor.insertText(dead + e.key);
          }
          return;
        }

        // Non-printable key (Enter, arrows, etc.): commit the accent and let the key run
        this.editor.insertText(dead);
      }
    }

    const isRenaming = Boolean(this.editor.renamingTabId);
    if (isRenaming) {
      if (e.key === "Enter") {
        e.preventDefault();
        this.editor.finishRenameTab(true);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        this.editor.finishRenameTab(false);
        return;
      }
      if (
        ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Tab"].includes(e.key)
      ) {
        e.preventDefault();
        return;
      }
    }

    const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey;
    const shift = e.shiftKey;
    const doc = this.editor.targetDoc;
    let textChanged = false;
    let editLine = doc.cursor.line;

    if (this.editor.tutorialMenuOpen && e.key === "Escape") {
      e.preventDefault();
      this.editor.toggleTutorialMenu(false);
      return;
    }

    if (!isRenaming && ctrl && (e.code === "Space" || e.key === " ")) {
      e.preventDefault();
      this.editor.triggerCompletions(true);
      return;
    }

    if (!isRenaming && this.editor.completionMenu) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        this.editor.moveCompletionSelection(1);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        this.editor.moveCompletionSelection(-1);
        return;
      }
      if (e.key === "PageDown") {
        e.preventDefault();
        this.editor.moveCompletionSelection(5);
        return;
      }
      if (e.key === "PageUp") {
        e.preventDefault();
        this.editor.moveCompletionSelection(-5);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        this.editor.acceptCompletion();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        this.editor.closeCompletions();
        return;
      }
    }

    if (
      !isRenaming &&
      e.key === "Tab" &&
      !shift &&
      !ctrl &&
      !e.altKey &&
      !e.metaKey
    ) {
      if (this.editor.tryExpandMathAbbreviation?.()) {
        e.preventDefault();
        this.editor.closeCompletions(false);
        this.editor.resetCaretBlink();
        this.editor.renderer.ensureVisibleCursor(doc, this.editor.consoleOpen);
        this.syncCaretBounds();
        this.editor.render();
        return;
      }
    }

    const selStartLine = doc.inSelection
      ? doc.getOrderedSelection().start.line
      : editLine;

    switch (e.key) {
      case "ArrowRight":
        e.preventDefault();
        doc.moveRight({ ctrl, shift });
        break;
      case "ArrowLeft":
        e.preventDefault();
        doc.moveLeft({ ctrl, shift });
        break;
      case "ArrowUp":
        e.preventDefault();
        doc.moveUp({ ctrl, shift });
        break;
      case "ArrowDown":
        e.preventDefault();
        doc.moveDown({ ctrl, shift });
        break;
      case "End":
        e.preventDefault();
        doc.moveEnd({ ctrl, shift });
        break;
      case "Home":
        e.preventDefault();
        doc.moveHome({ ctrl, shift });
        break;
      case "PageUp":
        e.preventDefault();
        doc.movePageUp({
          shift,
          linesPerPage: this.editor.renderer.getLinesPerPage(),
        });
        break;
      case "PageDown":
        e.preventDefault();
        doc.movePageDown({
          shift,
          linesPerPage: this.editor.renderer.getLinesPerPage(),
        });
        break;
      case "Enter":
        e.preventDefault();
        editLine = Math.min(editLine, doc.getOrderedSelection().start.line);
        doc.insertNewLine();
        textChanged = true;
        break;
      case "Backspace":
        e.preventDefault();
        editLine = Math.max(0, Math.min(editLine, selStartLine) - 1);
        doc.backspace({ ctrl });
        textChanged = true;
        break;
      case "Delete":
        e.preventDefault();
        editLine = Math.min(editLine, doc.getOrderedSelection().start.line);
        doc.delete({ ctrl });
        textChanged = true;
        break;
      case "Tab":
        e.preventDefault();
        editLine = Math.min(editLine, doc.getOrderedSelection().start.line);
        if (shift) {
          doc.untab();
        } else {
          doc.tab();
        }
        textChanged = true;
        break;
      default: {
        if (ctrl && e.key.length === 1) {
          this._handleShortcut(e);
          return;
        }
        if (this.useEditContext) {
          return;
        }
        const isFunctionKey = /^F\d+$/.test(e.key);
        const isPrintable =
          !isFunctionKey &&
          (e.key.length === 1 ||
            (e.key.length === 2 && !/^[A-Za-z]{2}$/.test(e.key)));

        if (isPrintable && !e.metaKey && (!e.ctrlKey || e.altKey)) {
          e.preventDefault();
          this.editor.insertText(e.key);
        }
        return;
      }
    }

    this.editor.resetCaretBlink();
    if (!isRenaming) {
      if (textChanged) {
        this.editor.onDocumentChanged(editLine);
      }
      this.editor.clearHover(false);
      if (e.key === "Backspace" || e.key === "Delete") {
        this.editor.refreshCompletionsIfOpen();
      } else if (
        [
          "ArrowLeft",
          "ArrowRight",
          "Home",
          "End",
          "PageUp",
          "PageDown",
        ].includes(e.key)
      ) {
        this.editor.closeCompletions(false);
      }
      this.editor.renderer.ensureVisibleCursor(doc, this.editor.consoleOpen);
    }
    this.syncCaretBounds();
    this.editor.render();
  }

  _handleShortcut(e) {
    const key = e.key.toLowerCase();
    const doc = this.editor.targetDoc;
    const isRenaming = Boolean(this.editor.renamingTabId);

    this.editor.closeCompletions(false);
    this.editor.toggleTutorialMenu(false, false);

    switch (key) {
      case "a":
        e.preventDefault();
        if (
          !isRenaming &&
          this.editor.consoleFocused &&
          this.editor.consoleOpen &&
          this.editor.bottomTab === "console"
        ) {
          this.editor.selectConsoleAll();
          break;
        }
        doc.selectAll();
        this.editor.resetCaretBlink();
        this.editor.render();
        break;
      case "s":
        e.preventDefault();
        if (!isRenaming) {
          this.editor.saveActiveFileToDisk(e.shiftKey);
        }
        break;
      case "j":
        e.preventDefault();
        this.editor.toggleConsole();
        break;
      case "z":
        e.preventDefault();
        if (e.shiftKey) {
          if (doc.redo() && !isRenaming) this.editor.onDocumentChanged(0);
        } else {
          if (doc.undo() && !isRenaming) this.editor.onDocumentChanged(0);
        }
        this.editor.resetCaretBlink();
        if (!isRenaming) {
          this.editor.renderer.ensureVisibleCursor(
            doc,
            this.editor.consoleOpen,
          );
        }
        this.syncCaretBounds();
        this.editor.render();
        break;
      case "y":
        e.preventDefault();
        if (doc.redo() && !isRenaming) this.editor.onDocumentChanged(0);
        this.editor.resetCaretBlink();
        if (!isRenaming) {
          this.editor.renderer.ensureVisibleCursor(
            doc,
            this.editor.consoleOpen,
          );
        }
        this.syncCaretBounds();
        this.editor.render();
        break;
      default:
        break;
    }
  }
}
