export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.dpr = 1;
    this.topBarHeight = 36;

    this.consoleHeight = 190;
    this.consoleHeaderHeight = 30;
    this.consoleFontSize = 14;
    this.consoleLineHeight = 20;

    this.plotRect = null;
    this.lastPlotBounds = null;

    this.fontSize = 16;
    this.lineHeight = 20;
    this.paddingHeight = 16;
    this.paddingWidth = 40;
    this.log10NbLines = 1;
    this.fontFamily =
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

    // Stores interactive top bar hitboxes from the latest frame
    this.uiHitboxes = [];
    this.renameBoxMeta = null;

    this.completionMaxVisible = 8;
    this.completionRowHeight = 24;
    this.completionBoxRect = null;

    this.tutorialBoxRect = null;
    this.tutorialBtnRight = 0;

    this.measure();
  }

  setDpr(dpr) {
    this.dpr = dpr;
    this.measure();
  }

  zoom(delta) {
    const step = Math.max(-1, Math.min(1, delta));
    this.fontSize = Math.max(12, Math.min(64, this.fontSize + 4 * -step));
    this.lineHeight = this.fontSize + 4;
    this.measure();
  }

  zoomConsole(delta) {
    const step = Math.max(-1, Math.min(1, delta));
    this.consoleFontSize = Math.max(
      10,
      Math.min(48, this.consoleFontSize + 2 * -step),
    );
    this.consoleLineHeight = this.consoleFontSize + 6;
    this.measure();
  }

  setConsoleHeight(newHeight) {
    const h = this.canvas.height / this.dpr;
    const minH = this.consoleHeaderHeight + 40;
    const maxH = Math.max(minH, h - this.topBarHeight - 80);
    this.consoleHeight = Math.max(minH, Math.min(maxH, newHeight));
  }

  measure() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.font = `${this.consoleFontSize}px ${this.fontFamily}`;
    this.consoleCharWidth = ctx.measureText("M").width;
    ctx.font = `${this.fontSize}px ${this.fontFamily}`;
    this.charWidth = ctx.measureText("M").width;
  }

  adjustPaddingWidth(nbLines) {
    this.log10NbLines = Math.max(
      1,
      Math.floor(Math.log10(Math.max(1, nbLines))) + 1,
    );
    this.paddingWidth = 16 + this.log10NbLines * this.charWidth + 8;
  }

  getLinesPerPage(consoleOpen = false) {
    const bottomSpace = consoleOpen ? this.consoleHeight : 0;
    const h = this.canvas.height / this.dpr - this.topBarHeight - bottomSpace;
    return Math.max(
      1,
      Math.floor((h - 2 * this.paddingHeight) / this.lineHeight),
    );
  }

  posFromMouseEvent(e, doc) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    this.adjustPaddingWidth(doc.getNbLines());

    const contentX = x + doc.scrollX - this.paddingWidth;
    const contentY = y - this.topBarHeight + doc.scrollY - this.paddingHeight;

    const nbLines = doc.getNbLines();
    const line = Math.max(
      0,
      Math.min(nbLines - 1, Math.floor(contentY / this.lineHeight)),
    );
    const maxCol = doc.lineAt(line).content.length;
    const col = Math.max(
      0,
      Math.min(maxCol, Math.round(contentX / this.charWidth)),
    );

    return { line, col };
  }

  posFromRenameInput(mouseX, renameDoc) {
    if (!this.renameBoxMeta || !renameDoc) return 0;
    const { textX, charW } = this.renameBoxMeta;
    const relX = mouseX - textX + renameDoc.scrollX;
    const maxCol = renameDoc.lineAt(0).content.length;
    return Math.max(0, Math.min(maxCol, Math.round(relX / charW)));
  }

  posFromConsoleMouse(x, y, logs, scrollY) {
    if (!logs || logs.length === 0) return null;
    const h = this.canvas.height / this.dpr;
    const bodyTop = h - this.consoleHeight + this.consoleHeaderHeight;
    const line = Math.max(
      0,
      Math.min(
        logs.length - 1,
        Math.floor((y - (bodyTop + 8) + scrollY) / this.consoleLineHeight),
      ),
    );
    // "> " prefix is 2 monospace chars starting at x = 12
    const textX = 12 + 2 * this.consoleCharWidth;
    const lineText = logs[line]?.text ?? "";
    const col = Math.max(
      0,
      Math.min(lineText.length, Math.round((x - textX) / this.consoleCharWidth)),
    );
    return { line, col };
  }

  hitTestUI(x, y, consoleOpen = false) {
    for (let i = this.uiHitboxes.length - 1; i >= 0; i--) {
      const box = this.uiHitboxes[i];
      if (
        x >= box.x &&
        x <= box.x + box.w &&
        y >= box.y &&
        y <= box.y + box.h
      ) {
        return box;
      }
    }
    if (y <= this.topBarHeight) {
      return { type: "topbar_empty" };
    }
    const h = this.canvas.height / this.dpr;
    if (consoleOpen && y >= h - this.consoleHeight) {
      return { type: "console_body" };
    }
    return null;
  }

  ensureVisibleCursor(doc, consoleOpen = false) {
    const viewW = this.canvas.width / this.dpr;
    const bottomSpace = consoleOpen ? this.consoleHeight : 0;
    const viewH =
      this.canvas.height / this.dpr - this.topBarHeight - bottomSpace;

    this.adjustPaddingWidth(doc.getNbLines());

    const caretX = doc.cursor.col * this.charWidth;
    const caretY = doc.cursor.line * this.lineHeight;

    const hMargin = this.charWidth * 5;
    const vMargin = this.lineHeight * 2;

    const visibleWidth = Math.max(
      this.charWidth * 10,
      viewW - this.paddingWidth,
    );
    const visibleHeight = Math.max(
      this.lineHeight * 2,
      viewH - this.paddingHeight,
    );

    if (caretX < doc.scrollX + hMargin) {
      doc.scrollX = Math.max(0, caretX - hMargin);
    } else if (caretX > doc.scrollX + visibleWidth - hMargin) {
      doc.scrollX = caretX - visibleWidth + hMargin;
    }

    if (caretY < doc.scrollY + vMargin) {
      doc.scrollY = Math.max(0, caretY - vMargin);
    } else if (caretY > doc.scrollY + visibleHeight - vMargin) {
      doc.scrollY = caretY - visibleHeight + vMargin;
    }
  }

  render(
    doc,
    documents,
    highlighter,
    theme,
    caretVisible,
    mousePos = null,
    uiState = {},
  ) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const w = this.canvas.width / this.dpr;
    const h = this.canvas.height / this.dpr;
    const editorTop = this.topBarHeight;
    const bottomPanelH = uiState.consoleOpen ? this.consoleHeight : 0;
    const editorH = Math.max(0, h - editorTop - bottomPanelH);
    const nbLines = doc.getNbLines();

    const allDiagnostics = uiState.diagnostics ?? [];
    const activeDiagnostics = allDiagnostics.filter(
      (d) => !d.file || d.file === doc.id,
    );
    const diagnosticsByLine = new Map();
    for (const diag of activeDiagnostics) {
      const lineIdx = Math.max(0, Math.min(nbLines - 1, diag.line - 1));
      if (!diagnosticsByLine.has(lineIdx)) {
        diagnosticsByLine.set(lineIdx, []);
      }
      diagnosticsByLine.get(lineIdx).push(diag);
    }

    this.completionBoxRect = null;
    this.tutorialBoxRect = null;

    this.adjustPaddingWidth(nbLines);

    // Editor Background
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = theme.get("background") ?? "#0b0f19";
    ctx.fillRect(0, editorTop, w, editorH);

    ctx.font = `${this.fontSize}px ${this.fontFamily}`;
    ctx.textBaseline = "top";

    const startLine = Math.max(0, Math.floor(doc.scrollY / this.lineHeight));
    const visibleLines =
      Math.ceil((editorH - this.paddingHeight) / this.lineHeight) + 1;
    const endLine = Math.min(nbLines, startLine + visibleLines);

    const { start: selStart, end: selEnd } = doc.getOrderedSelection();

    // Clip code area below Top Bar and right of Gutter
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      this.paddingWidth,
      editorTop,
      Math.max(0, w - this.paddingWidth),
      editorH,
    );
    ctx.clip();

    const minChar = Math.max(0, Math.floor(doc.scrollX / this.charWidth));
    const maxChar =
      minChar + Math.ceil((w - this.paddingWidth) / this.charWidth) + 2;

    for (let i = startLine; i < endLine; i++) {
      const x = this.paddingWidth - doc.scrollX;
      const y =
        editorTop + this.paddingHeight + i * this.lineHeight - doc.scrollY;
      const lineContent = doc.lineAt(i).content;

      if (doc.inSelection && selStart.line <= i && selEnd.line >= i) {
        const selColStart = selStart.line < i ? 0 : selStart.col;
        const selColEnd = selEnd.line > i ? lineContent.length : selEnd.col;
        const highlightWidth = Math.max(
          (selColEnd - selColStart) * this.charWidth,
          selEnd.line > i ? this.charWidth * 0.5 : 0,
        );

        ctx.fillStyle = theme.get("selection") ?? "rgba(255, 255, 255, 0.3)";
        ctx.fillRect(
          x + selColStart * this.charWidth,
          y - 2,
          highlightWidth,
          this.lineHeight,
        );
      }

      const tokens = highlighter.tokenize(i);
      let pastNbChars = 0;

      for (const token of tokens) {
        const tokenLen = token.val.length;
        const tokenEnd = pastNbChars + tokenLen;

        if (tokenEnd <= minChar) {
          pastNbChars = tokenEnd;
          continue;
        }
        if (pastNbChars >= maxChar) {
          break;
        }

        const sliceStart = Math.max(0, minChar - pastNbChars);
        const sliceEnd = Math.min(tokenLen, maxChar - pastNbChars);
        const visibleSlice = token.val.slice(sliceStart, sliceEnd);
        const drawX = x + (pastNbChars + sliceStart) * this.charWidth;

        ctx.fillStyle =
          theme.get(token.type) ?? theme.get("default") ?? "#ffffff";
        ctx.fillText(visibleSlice, drawX, y);

        pastNbChars = tokenEnd;
      }

      const lineDiags = diagnosticsByLine.get(i);
      if (lineDiags) {
        for (const diag of lineDiags) {
          const startCol = Math.max(
            0,
            Math.min(lineContent.length, diag.column - 1),
          );
          const spanChars = Math.max(1, diag.length);
          const sx = x + startCol * this.charWidth;
          const sw = spanChars * this.charWidth;
          const sy = y + this.fontSize + 2;
          const color =
            diag.severity === "warning"
              ? (theme.get("literal") ?? "#ffcb6b")
              : (theme.get("special") ?? "#f07178");

          this._drawSquiggle(sx, sy, sw, color);
        }
      }
    }

    // Dead-key composition
    const compText = !uiState.renamingTabId
      ? (uiState.compositionText ?? "")
      : "";
    let compWidth = 0;

    if (compText) {
      const compX =
        this.paddingWidth + doc.cursor.col * this.charWidth - doc.scrollX;
      const compY =
        editorTop +
        this.paddingHeight +
        doc.cursor.line * this.lineHeight -
        doc.scrollY;
      compWidth = Math.max(this.charWidth, ctx.measureText(compText).width);

      ctx.fillStyle = theme.get("selection") ?? "rgba(130, 170, 255, 0.25)";
      ctx.fillRect(compX, compY - 2, compWidth, this.lineHeight);

      ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
      ctx.fillText(compText, compX, compY);

      ctx.strokeStyle = theme.get("foreground") ?? "#e6edf3";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(compX, compY + this.fontSize + 2);
      ctx.lineTo(compX + compWidth, compY + this.fontSize + 2);
      ctx.stroke();
    }

    if (uiState.ctrlHoverTarget && !uiState.renamingTabId) {
      const t = uiState.ctrlHoverTarget;
      const ux = this.paddingWidth + (t.column - 1) * this.charWidth - doc.scrollX;
      const uy =
        editorTop +
        this.paddingHeight +
        (t.line - 1) * this.lineHeight -
        doc.scrollY +
        this.fontSize +
        1;
      const uw = Math.max(1, t.length) * this.charWidth;
      ctx.strokeStyle = theme.get("accent") ?? "#3b82f6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ux, uy);
      ctx.lineTo(ux + uw, uy);
      ctx.stroke();
    }

    // Caret
    if (caretVisible) {
      const cx =
        this.paddingWidth +
        doc.cursor.col * this.charWidth +
        compWidth -
        doc.scrollX;
      const cy =
        editorTop +
        this.paddingHeight +
        doc.cursor.line * this.lineHeight -
        2 -
        doc.scrollY;
      if (
        cx >= this.paddingWidth - 2 &&
        cx <= w + 2 &&
        cy >= editorTop - this.lineHeight &&
        cy <= editorTop + editorH
      ) {
        ctx.fillStyle = theme.get("caret") ?? "#ffffff";
        ctx.fillRect(cx, cy, 2, this.lineHeight);
      }
    }

    ctx.restore();

    // Draw Gutter (clipped vertically below the top bar)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, editorTop, this.paddingWidth, editorH);
    ctx.clip();
    for (let i = startLine; i < endLine; i++) {
      const y =
        editorTop + this.paddingHeight + i * this.lineHeight - doc.scrollY;
      const lineNumber = String(i + 1).padStart(this.log10NbLines, " ");
      const lineDiags = diagnosticsByLine.get(i);
      const hasError = Boolean(lineDiags?.some((d) => d.severity !== "warning"));
      const hasWarning = Boolean(lineDiags && !hasError);

      ctx.fillStyle = hasError
        ? (theme.get("special") ?? "#f07178")
        : hasWarning
          ? (theme.get("literal") ?? "#ffcb6b")
          : (theme.get("gutter") ?? "rgba(255, 255, 255, 0.5)");
      ctx.fillText(lineNumber, 8, y);

      if (hasError || hasWarning) {
        ctx.beginPath();
        ctx.arc(4, y + this.fontSize / 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Draw IDE Top Bar
    this._drawTopBar(w, doc, documents, theme, mousePos, caretVisible, uiState);

    // Draw Bottom Console Panel (if open)
    if (uiState.consoleOpen) {
      this._drawConsole(w, h, theme, mousePos, uiState);
    }

    let diagShown = false;
    if (
      activeDiagnostics.length > 0 &&
      mousePos &&
      !uiState.resizingConsole &&
      !uiState.completionMenu
    ) {
      diagShown = this._drawDiagnosticTooltip(
        w,
        h,
        doc,
        diagnosticsByLine,
        theme,
        mousePos,
        uiState,
      );
    }

    if (
      !diagShown &&
      !uiState.completionMenu &&
      !uiState.resizingConsole &&
      uiState.hoverInfo
    ) {
      this._drawHoverCard(w, h, doc, theme, uiState.hoverInfo, uiState);
    }

    if (uiState.completionMenu) {
      this._drawCompletionMenu(w, h, doc, theme, mousePos, uiState);
    }

    if (uiState.tutorialMenuOpen) {
      this._drawTutorialMenu(w, h, documents, theme, mousePos, uiState);
    }

    if (uiState.saveStatus) {
      ctx.save();
      ctx.font = `12px ${this.fontFamily}`;
      ctx.textBaseline = "middle";
      const padX = 12;
      const pillH = 26;
      const pillW = ctx.measureText(uiState.saveStatus).width + padX * 2;
      const pillX = w - pillW - 14;
      const pillY = editorTop + editorH - pillH - 12;

      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(pillX + 2, pillY + 2, pillW, pillH);

      ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
      ctx.fillRect(pillX, pillY, pillW, pillH);

      ctx.strokeStyle = theme.get("string") ?? "#a3be8c";
      ctx.lineWidth = 1;
      ctx.strokeRect(pillX, pillY, pillW, pillH);

      ctx.fillStyle = theme.get("string") ?? "#a3be8c";
      ctx.fillText(uiState.saveStatus, pillX + padX, pillY + pillH / 2 + 1);
      ctx.restore();
    }

    // Draw Custom Mouse Cursor on top of everything
    if (mousePos) {
      this._drawMouseCursor(mousePos, theme, uiState);
    }
  }

  _drawTopBar(
    w,
    activeDoc,
    documents,
    theme,
    mousePos,
    caretVisible,
    uiState = {},
  ) {
    const ctx = this.ctx;
    const h = this.topBarHeight;
    const { renamingTabId, renameDoc } = uiState;
    this.uiHitboxes = [];
    this.renameBoxMeta = null;

    ctx.save();
    ctx.font = `13px ${this.fontFamily}`;
    ctx.textBaseline = "middle";

    ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(0, h - 1, w, 1);

    let tabX = 0;
    const tabWidth = 150;
    const canCloseTabs = documents.size > 1;

    for (const [id] of documents) {
      const isActive = id === activeDoc.id;
      const isRenaming = id === renamingTabId;
      const isHovered =
        mousePos &&
        mousePos.y <= h &&
        mousePos.x >= tabX &&
        mousePos.x <= tabX + tabWidth;

      if (isActive) {
        ctx.fillStyle = theme.get("tabActiveBg") ?? "#0b0f19";
        ctx.fillRect(tabX, 0, tabWidth, h);
        ctx.fillStyle = theme.get("accent") ?? "#3b82f6";
        ctx.fillRect(tabX, 0, tabWidth, 2);
      } else if (isHovered) {
        ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
        ctx.fillRect(tabX, 0, tabWidth, h - 1);
      }

      ctx.fillStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(tabX + tabWidth - 1, 0, 1, h);

      if (isRenaming && renameDoc) {
        const boxX = tabX + 8;
        const boxY = 6;
        const boxW = tabWidth - (canCloseTabs ? 36 : 16);
        const boxH = h - 12;
        const textX = boxX + 4;
        const innerW = boxW - 8;

        const charW = ctx.measureText("M").width;
        this.renameBoxMeta = { boxX, boxY, boxW, boxH, textX, charW };

        const caretPx = renameDoc.cursor.col * charW;
        if (caretPx < renameDoc.scrollX) {
          renameDoc.scrollX = caretPx;
        } else if (caretPx > renameDoc.scrollX + innerW - 2) {
          renameDoc.scrollX = Math.max(0, caretPx - innerW + 2);
        }

        // Input box background & border
        ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = theme.get("accent") ?? "#3b82f6";
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        // Clip contents to the input box
        ctx.save();
        ctx.beginPath();
        ctx.rect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);
        ctx.clip();

        const text = renameDoc.lineAt(0).content;

        // Selection highlight inside the rename box
        if (renameDoc.inSelection) {
          const { start, end } = renameDoc.getOrderedSelection();
          const selX = textX + start.col * charW - renameDoc.scrollX;
          const selW = (end.col - start.col) * charW;
          ctx.fillStyle = theme.get("selection") ?? "rgba(110, 170, 255, 0.28)";
          ctx.fillRect(selX, boxY + 2, selW, boxH - 4);
        }

        // Filename text
        ctx.fillStyle = theme.get("foreground") ?? "#ffffff";
        ctx.fillText(text, textX - renameDoc.scrollX, h / 2 + 1);

        // Caret at exact cursor column
        if (caretVisible) {
          const cx = textX + renameDoc.cursor.col * charW - renameDoc.scrollX;
          ctx.fillStyle = theme.get("caret") ?? "#ffffff";
          ctx.fillRect(cx, boxY + 3, 1.5, boxH - 6);
        }

        ctx.restore();
      } else {
        // Standard tab title
        ctx.fillStyle = isActive
          ? (theme.get("foreground") ?? "#ffffff")
          : (theme.get("gutter") ?? "rgba(255, 255, 255, 0.5)");
        const label = id.length > 14 ? id.slice(0, 13) + "…" : id;
        ctx.fillText(label, tabX + 12, h / 2 + 1);
      }

      this.uiHitboxes.push({
        type: "tab",
        id,
        x: tabX,
        y: 0,
        w: tabWidth,
        h,
      });

      if (canCloseTabs) {
        const closeSize = 18;
        const closeX = tabX + tabWidth - closeSize - 8;
        const closeY = (h - closeSize) / 2;
        const closeHovered =
          mousePos &&
          mousePos.x >= closeX &&
          mousePos.x <= closeX + closeSize &&
          mousePos.y >= closeY &&
          mousePos.y <= closeY + closeSize;

        if (closeHovered) {
          ctx.fillStyle = "rgba(240, 113, 120, 0.25)";
          ctx.fillRect(closeX, closeY, closeSize, closeSize);
          ctx.fillStyle = "#f07178";
        } else {
          ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.5)";
        }

        ctx.fillText("×", closeX + 5, h / 2 + 1);

        this.uiHitboxes.push({
          type: "close_tab",
          id,
          x: closeX,
          y: closeY,
          w: closeSize,
          h: closeSize,
        });
      }

      tabX += tabWidth;
    }

    // '+' New Tab button
    const addBtnW = 36;
    const addHovered =
      mousePos &&
      mousePos.y <= h &&
      mousePos.x >= tabX &&
      mousePos.x <= tabX + addBtnW;

    if (addHovered) {
      ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
      ctx.fillRect(tabX, 0, addBtnW, h - 1);
    }
    ctx.fillStyle = theme.get("foreground") ?? "#ffffff";
    ctx.fillText("+", tabX + 14, h / 2 + 1);

    this.uiHitboxes.push({
      type: "new_tab",
      x: tabX,
      y: 0,
      w: addBtnW,
      h,
    });

    // '>_ Console' Toggle Button
    const consoleBtnW = 94;
    const consoleBtnH = 24;
    const consoleBtnX = w - 76 - 12 - consoleBtnW - 8;
    const consoleBtnY = (h - consoleBtnH) / 2;
    const consoleHovered =
      mousePos &&
      mousePos.x >= consoleBtnX &&
      mousePos.x <= consoleBtnX + consoleBtnW &&
      mousePos.y >= consoleBtnY &&
      mousePos.y <= consoleBtnY + consoleBtnH;

    ctx.fillStyle =
      uiState.consoleOpen || consoleHovered
        ? (theme.get("tabHoverBg") ?? "#161f33")
        : "transparent";
    ctx.fillRect(consoleBtnX, consoleBtnY, consoleBtnW, consoleBtnH);

    ctx.strokeStyle = uiState.consoleOpen
      ? (theme.get("accent") ?? "#3b82f6")
      : (theme.get("border") ?? "rgba(255, 255, 255, 0.2)");
    ctx.strokeRect(consoleBtnX, consoleBtnY, consoleBtnW, consoleBtnH);

    ctx.fillStyle = theme.get("foreground") ?? "#ffffff";
    ctx.fillText(">_ Console", consoleBtnX + 10, h / 2 + 1);

    this.uiHitboxes.push({
      type: "toggle_console",
      x: consoleBtnX,
      y: consoleBtnY,
      w: consoleBtnW,
      h: consoleBtnH,
    });

    // '? Tutorial' Dropdown Button
    const tutBtnW = 92;
    const tutBtnH = 24;
    const tutBtnX = consoleBtnX - tutBtnW - 8;
    const tutBtnY = (h - tutBtnH) / 2;
    this.tutorialBtnRight = tutBtnX + tutBtnW;

    const tutHovered =
      mousePos &&
      mousePos.x >= tutBtnX &&
      mousePos.x <= tutBtnX + tutBtnW &&
      mousePos.y >= tutBtnY &&
      mousePos.y <= tutBtnY + tutBtnH;

    ctx.fillStyle =
      uiState.tutorialMenuOpen || tutHovered
        ? (theme.get("tabHoverBg") ?? "#161f33")
        : "transparent";
    ctx.fillRect(tutBtnX, tutBtnY, tutBtnW, tutBtnH);

    ctx.strokeStyle = uiState.tutorialMenuOpen
      ? (theme.get("accent") ?? "#3b82f6")
      : (theme.get("border") ?? "rgba(255, 255, 255, 0.2)");
    ctx.strokeRect(tutBtnX, tutBtnY, tutBtnW, tutBtnH);

    ctx.fillStyle = theme.get("foreground") ?? "#ffffff";
    ctx.fillText("? Tutorial", tutBtnX + 10, h / 2 + 1);

    this.uiHitboxes.push({
      type: "toggle_tutorial",
      x: tutBtnX,
      y: tutBtnY,
      w: tutBtnW,
      h: tutBtnH,
    });

    // '▶ Run' Button on the right side
    const runW = 76;
    const runH = 24;
    const runX = w - runW - 12;
    const runY = (h - runH) / 2;
    const runHovered =
      mousePos &&
      mousePos.x >= runX &&
      mousePos.x <= runX + runW &&
      mousePos.y >= runY &&
      mousePos.y <= runY + runH;

    const running = Boolean(uiState.isRunning);
    const runLabel = running ? "■ Stop" : "▶ Run";
    const runBg = running
      ? (theme.get("special") ?? "#f07178")
      : (theme.get("accent") ?? "#3b82f6");

    ctx.fillStyle = runHovered ? (theme.get("keyword") ?? "#c792ea") : runBg;
    ctx.fillRect(runX, runY, runW, runH);

    ctx.fillStyle = "#ffffff";
    ctx.fillText(runLabel, runX + 14, h / 2 + 1);

    this.uiHitboxes.push({
      type: running ? "stop" : "run",
      x: runX,
      y: runY,
      w: runW,
      h: runH,
    });

    ctx.restore();
  }

  _drawConsole(w, h, theme, mousePos, uiState) {
    const ctx = this.ctx;
    const top = h - this.consoleHeight;
    const headerH = this.consoleHeaderHeight;
    const logs = uiState.consoleLogs ?? [];
    const scrollY = uiState.consoleScrollY ?? 0;

    ctx.save();

    // Console Panel Background
    ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
    ctx.fillRect(0, top, w, this.consoleHeight);

    // Console Header Bar & Borders
    ctx.fillStyle = theme.get("tabActiveBg") ?? "#0b0f19";
    ctx.fillRect(0, top, w, headerH);

    const resizeHovered =
      uiState.resizingConsole ||
      (mousePos && mousePos.y >= top - 4 && mousePos.y <= top + 4);

    this.uiHitboxes.push({
      type: "resize_console",
      x: 0,
      y: top - 4,
      w,
      h: 8,
    });

    // Highlight top border when hovered or dragging
    ctx.fillStyle = resizeHovered
      ? (theme.get("accent") ?? "#3b82f6")
      : (theme.get("border") ?? "rgba(255, 255, 255, 0.12)");
    ctx.fillRect(0, top - (resizeHovered ? 1 : 0), w, resizeHovered ? 2 : 1);

    ctx.fillStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(0, top + headerH - 1, w, 1);

    const activeTab = uiState.bottomTab ?? "console";
    const plotCount = (uiState.plotSeries ?? []).length;

    // CONSOLE / OUTPUT
    const tab1W = 128;
    ctx.font = `12px ${this.fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle =
      activeTab === "console"
        ? (theme.get("foreground") ?? "#ffffff")
        : (theme.get("gutter") ?? "rgba(255, 255, 255, 0.55)");
    ctx.fillText("CONSOLE / OUTPUT", 12, top + headerH / 2 + 1);
    if (activeTab === "console") {
      ctx.fillStyle = theme.get("accent") ?? "#3b82f6";
      ctx.fillRect(12, top + headerH - 2, 115, 2);
    }
    this.uiHitboxes.push({
      type: "bottom_tab_console",
      x: 6,
      y: top,
      w: tab1W,
      h: headerH,
    });

    // PLOT
    const tab2X = 148;
    const tab2Label = plotCount > 0 ? `PLOT (${plotCount})` : "PLOT";
    const tab2W = 78;
    ctx.fillStyle =
      activeTab === "plot"
        ? (theme.get("foreground") ?? "#ffffff")
        : (theme.get("gutter") ?? "rgba(255, 255, 255, 0.55)");
    ctx.fillText(tab2Label, tab2X, top + headerH / 2 + 1);
    if (activeTab === "plot") {
      ctx.fillStyle = theme.get("accent") ?? "#3b82f6";
      ctx.fillRect(tab2X, top + headerH - 2, tab2W - 10, 2);
    }
    this.uiHitboxes.push({
      type: "bottom_tab_plot",
      x: tab2X - 6,
      y: top,
      w: tab2W,
      h: headerH,
    });

    const tab3X = 234;
    const tab3Label = uiState.bytecodeStale ? "BYTECODE *" : "BYTECODE";
    const tab3W = 92;
    ctx.fillStyle =
      activeTab === "bytecode"
        ? (theme.get("foreground") ?? "#ffffff")
        : (theme.get("gutter") ?? "rgba(255, 255, 255, 0.55)");
    ctx.fillText(tab3Label, tab3X, top + headerH / 2 + 1);
    if (activeTab === "bytecode") {
      ctx.fillStyle = theme.get("accent") ?? "#3b82f6";
      ctx.fillRect(tab3X, top + headerH - 2, tab3W - 10, 2);
    }
    this.uiHitboxes.push({
      type: "bottom_tab_bytecode",
      x: tab3X - 6,
      y: top,
      w: tab3W,
      h: headerH,
    });

    const clearW = 52;
    const clearX = w - 68 - clearW;
    if (activeTab !== "bytecode") {
      // 'Clear' Button
      const clearH = 20;
      const clearY = top + (headerH - clearH) / 2;
      const clearHovered =
        mousePos &&
        mousePos.x >= clearX &&
        mousePos.x <= clearX + clearW &&
        mousePos.y >= clearY &&
        mousePos.y <= clearY + clearH;

      if (clearHovered) {
        ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
        ctx.fillRect(clearX, clearY, clearW, clearH);
      }
      ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.6)";
      ctx.fillText("Clear", clearX + 8, top + headerH / 2 + 1);

      this.uiHitboxes.push({
        type: "clear_console",
        x: clearX,
        y: clearY,
        w: clearW,
        h: clearH,
      });
    }

    if (activeTab === "plot" && plotCount > 0) {
      // 'Export PNG' button (to the left of Clear)
      const expW = 84;
      const expH = 20;
      const expX = clearX - expW - 8;
      const expY = top + (headerH - expH) / 2;
      const expHovered =
        mousePos &&
        mousePos.x >= expX && mousePos.x <= expX + expW &&
        mousePos.y >= expY && mousePos.y <= expY + expH;

      if (expHovered) {
        ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
        ctx.fillRect(expX, expY, expW, expH);
      }
      ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
      ctx.fillText("Export PNG", expX + 7, top + headerH / 2 + 1);
      this.uiHitboxes.push({ type: "export_plot", x: expX, y: expY, w: expW, h: expH });

      // 'Reset' button (only when panned or zoomed)
      if (uiState.plotView) {
        const rstW = 50;
        const rstH = 20;
        const rstX = expX - rstW - 8;
        const rstY = top + (headerH - rstH) / 2;
        const rstHovered =
          mousePos &&
          mousePos.x >= rstX && mousePos.x <= rstX + rstW &&
          mousePos.y >= rstY && mousePos.y <= rstY + rstH;

        if (rstHovered) {
          ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
          ctx.fillRect(rstX, rstY, rstW, rstH);
        }
        ctx.fillStyle = theme.get("accent") ?? "#3b82f6";
        ctx.fillText("Reset", rstX + 7, top + headerH / 2 + 1);
        this.uiHitboxes.push({ type: "reset_plot", x: rstX, y: rstY, w: rstW, h: rstH });
      }
    }

    // '×' Close Console Button
    const closeSize = 20;
    const closeX = w - closeSize - 12;
    const closeY = top + (headerH - closeSize) / 2;
    const closeHovered =
      mousePos &&
      mousePos.x >= closeX &&
      mousePos.x <= closeX + closeSize &&
      mousePos.y >= closeY &&
      mousePos.y <= closeY + closeSize;

    if (closeHovered) {
      ctx.fillStyle = "rgba(240, 113, 120, 0.25)";
      ctx.fillRect(closeX, closeY, closeSize, closeSize);
      ctx.fillStyle = "#f07178";
    } else {
      ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.6)";
    }
    ctx.fillText("×", closeX + 6, top + headerH / 2 + 1);

    this.uiHitboxes.push({
      type: "close_console",
      x: closeX,
      y: closeY,
      w: closeSize,
      h: closeSize,
    });

    const bodyTop = top + headerH;
    const bodyH = this.consoleHeight - headerH;

    ctx.beginPath();
    ctx.rect(0, bodyTop, w, bodyH);
    ctx.clip();

    if (activeTab === "plot") {
      this._drawPlotArea(
        0, bodyTop, w, bodyH, theme, mousePos,
        uiState.plotSeries ?? [],
        uiState.plotView ?? null,
        this.ctx
      );
      ctx.restore();
      return;
    }

    if (activeTab === "bytecode") {
      const bcLines = uiState.bytecodeLines ?? [];
      const bcScroll = uiState.bytecodeScrollY ?? 0;

      if (bcLines.length === 0) {
        ctx.font = `13px ${this.fontFamily}`;
        ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.5)";
        ctx.textBaseline = "middle";
        ctx.fillText(
          "No bytecode yet. Open a valid .qed file to inspect live VM instructions.",
          16,
          bodyTop + bodyH / 2,
        );
        ctx.restore();
        return;
      }

      ctx.font = `${this.consoleFontSize}px ${this.fontFamily}`;
      ctx.textBaseline = "top";
      const lineH = this.consoleLineHeight;
      const startIdx = Math.max(0, Math.floor(bcScroll / lineH));
      const endIdx = Math.min(bcLines.length, startIdx + Math.ceil(bodyH / lineH) + 1);

      for (let i = startIdx; i < endIdx; i++) {
        const entry = bcLines[i];
        const y = bodyTop + 8 + i * lineH - bcScroll;
        const clickable = typeof entry.line === "number";
        const hovered =
          clickable &&
          mousePos &&
          mousePos.y >= Math.max(bodyTop, y) &&
          mousePos.y < Math.min(h, y + lineH);

        if (hovered) {
          ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
          ctx.fillRect(0, y - 2, w, lineH);
        }

        if (entry.isHeader) {
          ctx.fillStyle = theme.get("accent") ?? "#3b82f6";
        } else if (uiState.bytecodeStale) {
          ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.5)";
        } else {
          ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
        }
        ctx.fillText(entry.text, 12, y);

        if (clickable && y + lineH > bodyTop && y < h) {
          const hitTop = Math.max(bodyTop, y);
          const hitBottom = Math.min(h, y + lineH);
          this.uiHitboxes.push({
            type: "bytecode_line",
            line: entry.line,
            column: entry.column ?? 1,
            x: 0,
            y: hitTop,
            w,
            h: hitBottom - hitTop,
          });
        }
      }

      ctx.restore();
      return;
    }

    ctx.font = `${this.consoleFontSize}px ${this.fontFamily}`;
    ctx.textBaseline = "top";

    const lineH = this.consoleLineHeight;
    const startIdx = Math.max(0, Math.floor(scrollY / lineH));
    const endIdx = Math.min(
      logs.length,
      startIdx + Math.ceil(bodyH / lineH) + 1,
    );

    for (let i = startIdx; i < endIdx; i++) {
      const entry = logs[i];
      const y = bodyTop + 8 + i * lineH - scrollY;

      const isClickable = typeof entry.line === "number";
      const rowHovered =
        isClickable &&
        mousePos &&
        mousePos.y >= Math.max(bodyTop, y) &&
        mousePos.y < Math.min(h, y + lineH);

      if (rowHovered) {
        ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
        ctx.fillRect(0, y - 2, w, lineH);
      }

      const consoleSel = uiState.consoleSelection;
      if (consoleSel && i >= consoleSel.start.line && i <= consoleSel.end.line) {
        const cStart = i === consoleSel.start.line ? consoleSel.start.col : 0;
        const cEnd = i === consoleSel.end.line ? consoleSel.end.col : entry.text.length;
        const textX = 12 + 2 * this.consoleCharWidth;
        const selW = Math.max(
          (cEnd - cStart) * this.consoleCharWidth,
          i < consoleSel.end.line ? this.consoleCharWidth * 0.5 : 0,
        );
        if (selW > 0) {
          ctx.fillStyle = theme.get("selection") ?? "rgba(130, 170, 255, 0.3)";
          ctx.fillRect(textX + cStart * this.consoleCharWidth, y - 2, selW, lineH);
        }
      }

      if (entry.type === "error") {
        ctx.fillStyle = theme.get("special") ?? "#f07178";
      } else if (entry.type === "warn") {
        ctx.fillStyle = theme.get("literal") ?? "#ffcb6b";
      } else if (entry.type === "success") {
        ctx.fillStyle = theme.get("string") ?? "#a3be8c";
      } else {
        ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
      }

      ctx.fillText(`> ${entry.text}`, 12, y);

      if (isClickable && y + lineH > bodyTop && y < h) {
        this.uiHitboxes.push({
          type: "console_error",
          file: entry.file,
          line: entry.line,
          column: entry.column ?? 1,
          x: 0,
          y: Math.max(bodyTop, y),
          w,
          h: lineH,
        });
      }
    }

    ctx.restore();
  }

  _drawMouseCursor(mousePos, theme, uiState = {}) {
    const ctx = this.ctx;
    const { x, y } = mousePos;
    const h = this.canvas.height / this.dpr;
    const consoleOpen = Boolean(uiState.consoleOpen);
    const editorBottom = consoleOpen ? h - this.consoleHeight : h;
    const color = theme.get("caret") ?? "#ffffff";

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;

    const onResizeBorder =
      consoleOpen &&
      (uiState.resizingConsole ||
        (y >= editorBottom - 4 && y <= editorBottom + 4));

    const overRenameBox =
      this.renameBoxMeta &&
      x >= this.renameBoxMeta.boxX &&
      x <= this.renameBoxMeta.boxX + this.renameBoxMeta.boxW &&
      y >= this.renameBoxMeta.boxY &&
      y <= this.renameBoxMeta.boxY + this.renameBoxMeta.boxH;

    const overCompletion =
      this.completionBoxRect &&
      x >= this.completionBoxRect.x &&
      x <= this.completionBoxRect.x + this.completionBoxRect.w &&
      y >= this.completionBoxRect.y &&
      y <= this.completionBoxRect.y + this.completionBoxRect.h;

    const overTutorial =
      this.tutorialBoxRect &&
      x >= this.tutorialBoxRect.x &&
      x <= this.tutorialBoxRect.x + this.tutorialBoxRect.w &&
      y >= this.tutorialBoxRect.y &&
      y <= this.tutorialBoxRect.y + this.tutorialBoxRect.h;

    const overConsoleText =
      consoleOpen &&
      uiState.bottomTab === "console" &&
      y > editorBottom + this.consoleHeaderHeight;

    if (onResizeBorder) {
      // Draw vertical resize cursor (ns-resize ↕)
      ctx.beginPath();
      // Horizontal divider bar
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      // Vertical shaft
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x, y + 8);
      // Up arrow head
      ctx.moveTo(x - 3, y - 5);
      ctx.lineTo(x, y - 8);
      ctx.lineTo(x + 3, y - 5);
      // Down arrow head
      ctx.moveTo(x - 3, y + 5);
      ctx.lineTo(x, y + 8);
      ctx.lineTo(x + 3, y + 5);
      ctx.stroke();
    } else if (
      !overCompletion &&
      !overTutorial &&
      !uiState.ctrlHoverTarget &&
      ((y > this.topBarHeight &&
        y < editorBottom - 4 &&
        x >= this.paddingWidth) ||
        overRenameBox ||
        overConsoleText)
    ) {
      // Draw I-Beam cursor
      const halfH = overRenameBox ? 7 : Math.round(this.lineHeight * 0.45);
      const serifW = 3;

      ctx.beginPath();
      ctx.moveTo(x, y - halfH);
      ctx.lineTo(x, y + halfH);
      ctx.moveTo(x - serifW, y - halfH);
      ctx.lineTo(x + serifW, y - halfH);
      ctx.moveTo(x - serifW, y + halfH);
      ctx.lineTo(x + serifW, y + halfH);
      ctx.stroke();
    } else {
      // Draw Pointer Arrow
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x + 4, y + 10);
      ctx.lineTo(x + 10, y + 10);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  _drawSquiggle(x, y, width, color) {
    const ctx = this.ctx;
    const step = 3.5;
    const amp = 1.75;
    const endX = x + Math.max(this.charWidth, width);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);

    let up = true;
    for (let px = x + step; px < endX; px += step) {
      ctx.lineTo(px, up ? y - amp : y + amp);
      up = !up;
    }
    ctx.lineTo(endX, y);
    ctx.stroke();
    ctx.restore();
  }

  _drawDiagnosticTooltip(
    w,
    h,
    doc,
    diagnosticsByLine,
    theme,
    mousePos,
    uiState,
  ) {
    const bottomPanelH = uiState.consoleOpen ? this.consoleHeight : 0;
    const editorBottom = h - bottomPanelH;

    if (
      mousePos.y <= this.topBarHeight ||
      mousePos.y >= editorBottom ||
      mousePos.x < this.paddingWidth
    ) {
      return false;
    }

    const contentX = mousePos.x + doc.scrollX - this.paddingWidth;
    const contentY =
      mousePos.y - this.topBarHeight + doc.scrollY - this.paddingHeight;
    const hoverLine = Math.floor(contentY / this.lineHeight);
    const hoverCol = Math.floor(contentX / this.charWidth);

    const lineDiags = diagnosticsByLine.get(hoverLine);
    if (!lineDiags) return false;

    const lineLen = doc.lineAt(hoverLine)?.content.length ?? 0;
    const hit = lineDiags.find((d) => {
      const startCol = Math.max(0, Math.min(lineLen, d.column - 1));
      const endCol = startCol + Math.max(1, d.length);
      return hoverCol >= startCol && hoverCol <= endCol;
    });
    if (!hit) return false;

    const ctx = this.ctx;
    ctx.save();
    ctx.font = `12px ${this.fontFamily}`;
    ctx.textBaseline = "middle";

    const label = `[${hit.phase}] ${hit.message}`;
    const padX = 10;
    const boxH = 26;
    const maxW = Math.max(160, w - 24);
    const textW = ctx.measureText(label).width;
    const boxW = Math.min(maxW, textW + padX * 2);

    const startCol = Math.max(0, Math.min(lineLen, hit.column - 1));
    const anchorX = this.paddingWidth + startCol * this.charWidth - doc.scrollX;
    const anchorY =
      this.topBarHeight +
      this.paddingHeight +
      hoverLine * this.lineHeight -
      doc.scrollY;

    const boxX = Math.max(8, Math.min(w - boxW - 8, anchorX));
    const boxY =
      anchorY - boxH - 6 > this.topBarHeight
        ? anchorY - boxH - 6
        : anchorY + this.lineHeight + 6;

    // Shadow & background
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(boxX + 2, boxY + 2, boxW, boxH);

    ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
    ctx.fillRect(boxX, boxY, boxW, boxH);

    ctx.strokeStyle =
      hit.severity === "warning"
        ? (theme.get("literal") ?? "#ffcb6b")
        : (theme.get("special") ?? "#f07178");
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
    ctx.fillText(label, boxX + padX, boxY + boxH / 2 + 1, boxW - padX * 2);
    ctx.restore();

    return true;
  }

  _kindBadge(kind, theme) {
    const map = {
      function: { tag: "fn", color: theme.get("function") ?? "#82aaff" },
      method: { tag: "m", color: theme.get("function") ?? "#82aaff" },
      struct: { tag: "st", color: theme.get("type") ?? "#ffcb6b" },
      trait: { tag: "tr", color: theme.get("type") ?? "#ffcb6b" },
      enum: { tag: "en", color: theme.get("type") ?? "#ffcb6b" },
      type: { tag: "typ", color: theme.get("type") ?? "#ffcb6b" },
      field: { tag: "fld", color: theme.get("string") ?? "#a3be8c" },
      property: { tag: "prp", color: theme.get("string") ?? "#a3be8c" },
      variable: { tag: "var", color: theme.get("accent") ?? "#3b82f6" },
      const: { tag: "cst", color: theme.get("literal") ?? "#f78c6c" },
      parameter: { tag: "arg", color: theme.get("accent") ?? "#3b82f6" },
      module: { tag: "mod", color: theme.get("keyword") ?? "#c792ea" },
      keyword: { tag: "kw", color: theme.get("keyword") ?? "#c792ea" },
    };
    return map[kind] ?? { tag: "•", color: theme.get("gutter") ?? "#888" };
  }

  _wrapText(ctx, text, maxWidth) {
    const out = [];
    for (const para of String(text).split("\n")) {
      const words = para.split(/\s+/);
      let line = "";
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth || !line) {
          line = candidate;
        } else {
          out.push(line);
          line = word;
        }
      }
      out.push(line);
    }
    return out;
  }

  _drawHoverCard(w, h, doc, theme, info, uiState) {
    const ctx = this.ctx;
    const bottomPanelH = uiState.consoleOpen ? this.consoleHeight : 0;
    const editorBottom = h - bottomPanelH;

    const anchorX =
      this.paddingWidth + (info.column - 1) * this.charWidth - doc.scrollX;
    const anchorY =
      this.topBarHeight +
      this.paddingHeight +
      (info.line - 1) * this.lineHeight -
      doc.scrollY;

    if (
      anchorY < this.topBarHeight - this.lineHeight ||
      anchorY > editorBottom
    ) {
      return;
    }

    ctx.save();
    const padX = 10;
    const padY = 8;
    const maxBoxW = Math.min(460, w - 24);
    const badge = this._kindBadge(info.kind, theme);

    ctx.font = `bold 12px ${this.fontFamily}`;
    const badgeW = 28;
    const sigTextW = ctx.measureText(info.signature).width;

    ctx.font = `12px ${this.fontFamily}`;
    const docLines = info.doc
      ? this._wrapText(ctx, info.doc, maxBoxW - padX * 2)
      : [];
    const docMaxW = docLines.reduce(
      (max, l) => Math.max(max, ctx.measureText(l).width),
      0,
    );

    const contentW = Math.max(badgeW + 8 + sigTextW, docMaxW);
    const boxW = Math.min(maxBoxW, Math.max(150, contentW + padX * 2));
    const headerH = 20;
    const docLineH = 17;
    const dividerH = docLines.length > 0 ? 10 : 0;
    const boxH = padY * 2 + headerH + dividerH + docLines.length * docLineH;

    const boxX = Math.max(8, Math.min(w - boxW - 8, anchorX));
    let boxY = anchorY - boxH - 6;
    if (boxY < this.topBarHeight + 4) {
      boxY = anchorY + this.lineHeight + 6;
    }
    boxY = Math.max(
      this.topBarHeight + 4,
      Math.min(editorBottom - boxH - 4, boxY),
    );

    ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
    ctx.fillRect(boxX, boxY, boxW, boxH);

    ctx.strokeStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Kind badge
    ctx.fillStyle = badge.color;
    ctx.fillRect(boxX + padX, boxY + padY + 1, badgeW, 16);
    ctx.font = `bold 10px ${this.fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0b0f19";
    ctx.fillText(badge.tag, boxX + padX + 4, boxY + padY + 9);

    // Signature
    ctx.font = `bold 12px ${this.fontFamily}`;
    ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
    ctx.fillText(
      info.signature,
      boxX + padX + badgeW + 8,
      boxY + padY + 9,
      boxW - padX * 2 - badgeW - 8,
    );

    // Doc comment
    if (docLines.length > 0) {
      const divY = boxY + padY + headerH + 4;
      ctx.fillStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(boxX + padX, divY, boxW - padX * 2, 1);

      ctx.font = `12px ${this.fontFamily}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = theme.get("gutter") ?? "rgba(230, 237, 243, 0.78)";
      let dy = divY + 6;
      for (const line of docLines) {
        ctx.fillText(line, boxX + padX, dy, boxW - padX * 2);
        dy += docLineH;
      }
    }

    ctx.restore();
  }

  _drawCompletionMenu(w, h, doc, theme, mousePos, uiState) {
    const menu = uiState.completionMenu;
    if (!menu || menu.items.length === 0) return;

    const ctx = this.ctx;
    const bottomPanelH = uiState.consoleOpen ? this.consoleHeight : 0;
    const editorBottom = h - bottomPanelH;

    const visibleCount = Math.min(this.completionMaxVisible, menu.items.length);
    const rowH = this.completionRowHeight;
    const padY = 4;
    const boxW = Math.min(340, w - 24);
    const boxH = visibleCount * rowH + padY * 2;

    const anchorCol = Math.max(
      0,
      (menu.replaceStartCol ?? doc.cursor.col + 1) - 1,
    );
    const caretX = this.paddingWidth + anchorCol * this.charWidth - doc.scrollX;
    const caretY =
      this.topBarHeight +
      this.paddingHeight +
      doc.cursor.line * this.lineHeight -
      doc.scrollY;

    const boxX = Math.max(8, Math.min(w - boxW - 8, caretX));
    let boxY = caretY + this.lineHeight + 4;
    if (boxY + boxH > editorBottom - 4) {
      boxY = Math.max(this.topBarHeight + 4, caretY - boxH - 4);
    }

    this.completionBoxRect = { x: boxX, y: boxY, w: boxW, h: boxH };

    ctx.save();

    // Popup shadow, background & border
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.fillRect(boxX + 3, boxY + 3, boxW, boxH);

    ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
    ctx.fillRect(boxX, boxY, boxW, boxH);

    ctx.strokeStyle = theme.get("accent") ?? "#3b82f6";
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Register popup backdrop hitbox first so rows pushed after it win clicks
    this.uiHitboxes.push({
      type: "completion_popup",
      x: boxX,
      y: boxY,
      w: boxW,
      h: boxH,
    });

    const hasScrollbar = menu.items.length > visibleCount;
    const innerRight = boxX + boxW - (hasScrollbar ? 10 : 6);

    ctx.textBaseline = "middle";

    for (let row = 0; row < visibleCount; row++) {
      const itemIdx = menu.scrollOffset + row;
      const item = menu.items[itemIdx];
      if (!item) break;

      const ry = boxY + padY + row * rowH;
      const isSelected = itemIdx === menu.selectedIndex;
      const isHovered =
        mousePos &&
        mousePos.x >= boxX &&
        mousePos.x <= boxX + boxW &&
        mousePos.y >= ry &&
        mousePos.y <= ry + rowH;

      if (isSelected) {
        ctx.fillStyle = theme.get("selection") ?? "rgba(59, 130, 246, 0.28)";
        ctx.fillRect(boxX + 1, ry, boxW - 2, rowH);
        ctx.fillStyle = theme.get("accent") ?? "#3b82f6";
        ctx.fillRect(boxX + 1, ry, 2, rowH);
      } else if (isHovered) {
        ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
        ctx.fillRect(boxX + 1, ry, boxW - 2, rowH);
      }

      // Kind badge
      const badge = this._kindBadge(item.kind, theme);
      const badgeX = boxX + 8;
      const badgeW = 24;
      ctx.fillStyle = badge.color;
      ctx.fillRect(badgeX, ry + 5, badgeW, rowH - 10);

      ctx.font = `bold 9px ${this.fontFamily}`;
      ctx.fillStyle = "#0b0f19";
      ctx.fillText(badge.tag, badgeX + 3, ry + rowH / 2 + 0.5);

      // Label
      const labelX = badgeX + badgeW + 8;
      ctx.font = `${isSelected ? "bold " : ""}13px ${this.fontFamily}`;
      ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
      const labelW = ctx.measureText(item.label).width;
      ctx.fillText(item.label, labelX, ry + rowH / 2 + 0.5);

      // Right-aligned detail (type/signature)
      if (item.detail) {
        ctx.font = `11px ${this.fontFamily}`;
        ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.5)";
        const maxDetailW = innerRight - (labelX + labelW + 12);
        if (maxDetailW > 28) {
          const detailW = Math.min(
            maxDetailW,
            ctx.measureText(item.detail).width,
          );
          ctx.fillText(
            item.detail,
            innerRight - detailW,
            ry + rowH / 2 + 0.5,
            maxDetailW,
          );
        }
      }

      this.uiHitboxes.push({
        type: "completion_item",
        index: itemIdx,
        x: boxX,
        y: ry,
        w: boxW,
        h: rowH,
      });
    }

    // Mini scrollbar thumb
    if (hasScrollbar) {
      const trackH = boxH - 8;
      const thumbH = Math.max(18, (visibleCount / menu.items.length) * trackH);
      const maxOffset = menu.items.length - visibleCount;
      const thumbY =
        boxY +
        4 +
        (menu.scrollOffset / Math.max(1, maxOffset)) * (trackH - thumbH);
      ctx.fillStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.25)";
      ctx.fillRect(boxX + boxW - 6, thumbY, 3, thumbH);
    }

    // Companion doc panel beside the popup for the selected item
    const selectedItem = menu.items[menu.selectedIndex];
    if (selectedItem?.doc) {
      const docW = 260;
      const padX = 10;
      let docX = boxX + boxW + 6;
      if (docX + docW > w - 8) {
        docX = boxX - docW - 6;
      }

      if (docX >= 8) {
        ctx.font = `12px ${this.fontFamily}`;
        const lines = this._wrapText(ctx, selectedItem.doc, docW - padX * 2);
        const docH = Math.max(46, 36 + lines.length * 17);
        const docY = Math.max(
          this.topBarHeight + 4,
          Math.min(editorBottom - docH - 4, boxY),
        );

        ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
        ctx.fillRect(docX, docY, docW, docH);

        ctx.strokeStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.2)";
        ctx.strokeRect(docX, docY, docW, docH);

        ctx.font = `bold 12px ${this.fontFamily}`;
        ctx.textBaseline = "top";
        ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
        const header = selectedItem.detail
          ? `${selectedItem.label} ${selectedItem.detail}`
          : selectedItem.label;
        ctx.fillText(header, docX + padX, docY + 8, docW - padX * 2);

        ctx.fillStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.12)";
        ctx.fillRect(docX + padX, docY + 26, docW - padX * 2, 1);

        ctx.font = `12px ${this.fontFamily}`;
        ctx.fillStyle = theme.get("gutter") ?? "rgba(230, 237, 243, 0.78)";
        let ly = docY + 32;
        for (const l of lines) {
          ctx.fillText(l, docX + padX, ly, docW - padX * 2);
          ly += 17;
        }
      }
    }

    ctx.restore();
  }

  _niceStep(range, targetTicks = 6) {
    if (range <= 0 || !Number.isFinite(range)) return 1;
    const rough = range / Math.max(1, targetTicks);
    const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / pow10;
    if (norm <= 1.5) return 1 * pow10;
    if (norm <= 3.5) return 2 * pow10;
    if (norm <= 7.5) return 5 * pow10;
    return 10 * pow10;
  }

  _formatTick(val) {
    if (Math.abs(val) < 1e-12) return "0";
    const abs = Math.abs(val);
    if (abs >= 1e5 || abs < 1e-3) return val.toExponential(1);
    return Number(val.toPrecision(6)).toString();
  }

  _computePlotBounds(seriesList) {
    let minX = Infinity;
    let maxX = -Infinity;
    const ys = [];
    let hasCurve = false;

    for (const s of seriesList) {
      if (s.kind === "curve") hasCurve = true;
      for (const pt of s.points) {
        if (!pt) continue;
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        ys.push(pt[1]);
      }
    }

    if (!Number.isFinite(minX) || ys.length === 0) return null;
    if (minX === maxX) { minX -= 1; maxX += 1; }

    ys.sort((a, b) => a - b);
    let minY = ys[0];
    let maxY = ys[ys.length - 1];

    if (hasCurve && ys.length >= 20) {
      const q = (p) => ys[Math.min(ys.length - 1, Math.floor(p * (ys.length - 1)))];
      const lo = q(0.02);
      const hi = q(0.98);
      const span = hi - lo || 1;
      const capLo = lo - 0.5 * span;
      const capHi = hi + 0.5 * span;
      if (minY < capLo) minY = capLo;
      if (maxY > capHi) maxY = capHi;
    }

    if (minY === maxY) { minY -= 1; maxY += 1; }
    const padY = (maxY - minY) * 0.1;
    return { minX, maxX, minY: minY - padY, maxY: maxY + padY };
  }

  _drawPlotArea(x, y, w, h, theme, mousePos, seriesList, plotView = null, targetCtx = this.ctx) {
    const ctx = targetCtx;
    const isLive = targetCtx === this.ctx;
    const palette = ["#82aaff", "#c3e88d", "#f07178", "#ffcb6b", "#c792ea", "#89ddff"];

    if (seriesList.length === 0) {
      if (isLive) {
        this.plotRect = null;
        this.lastPlotBounds = null;
      }
      ctx.font = `13px ${this.fontFamily}`;
      ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.5)";
      ctx.textBaseline = "middle";
      ctx.fillText("No plots yet. Use `import \"plot\"; plotFunc(x => sin(x));`", x + 16, y + h / 2);
      return;
    }

    let minX, maxX, minY, maxY;
    if (plotView) {
      ({ minX, maxX, minY, maxY } = plotView);
    } else {
      const autoBounds = this._computePlotBounds(seriesList);
      if (!autoBounds) return;
      ({ minX, maxX, minY, maxY } = autoBounds);
    }

    const padL = 56, padR = 16, padT = 12, padB = 26;
    const pw = Math.max(20, w - padL - padR);
    const ph = Math.max(20, h - padT - padB);
    const px0 = x + padL;
    const py0 = y + padT;

    if (isLive) {
      this.plotRect = { x: px0, y: py0, w: pw, h: ph };
      this.lastPlotBounds = { minX, maxX, minY, maxY };
    }

    const toPxX = (vx) => px0 + ((vx - minX) / (maxX - minX)) * pw;
    const toPxY = (vy) => py0 + (1 - (vy - minY) / (maxY - minY)) * ph;

    // Nice gridlines & tick labels
    ctx.font = `10px ${this.fontFamily}`;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1;

    const stepX = this._niceStep(maxX - minX, Math.max(3, Math.floor(pw / 95)));
    const firstX = Math.ceil(minX / stepX) * stepX;
    ctx.textBaseline = "top";
    for (let vx = firstX; vx <= maxX + stepX * 1e-6; vx += stepX) {
      const gx = toPxX(vx);
      if (gx < px0 - 1 || gx > px0 + pw + 1) continue;
      ctx.beginPath();
      ctx.moveTo(gx, py0);
      ctx.lineTo(gx, py0 + ph);
      ctx.stroke();

      const label = this._formatTick(vx);
      const lw = ctx.measureText(label).width;
      ctx.fillText(label, gx - lw / 2, py0 + ph + 6);
    }

    const stepY = this._niceStep(maxY - minY, Math.max(2, Math.floor(ph / 42)));
    const firstY = Math.ceil(minY / stepY) * stepY;
    ctx.textBaseline = "middle";
    for (let vy = firstY; vy <= maxY + stepY * 1e-6; vy += stepY) {
      const gy = toPxY(vy);
      if (gy < py0 - 1 || gy > py0 + ph + 1) continue;
      ctx.beginPath();
      ctx.moveTo(px0, gy);
      ctx.lineTo(px0 + pw, gy);
      ctx.stroke();

      const label = this._formatTick(vy);
      const lw = ctx.measureText(label).width;
      ctx.fillText(label, px0 - lw - 8, gy);
    }

    // Origin axes (x = 0, y = 0)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = 1.25;
    if (minX <= 0 && maxX >= 0) {
      const ox = toPxX(0);
      ctx.beginPath();
      ctx.moveTo(ox, py0);
      ctx.lineTo(ox, py0 + ph);
      ctx.stroke();
    }
    if (minY <= 0 && maxY >= 0) {
      const oy = toPxY(0);
      ctx.beginPath();
      ctx.moveTo(px0, oy);
      ctx.lineTo(px0 + pw, oy);
      ctx.stroke();
    }

    // Clip plot region & draw each series with asymptote/discontinuity breaking
    ctx.save();
    ctx.beginPath();
    ctx.rect(px0, py0, pw, ph);
    ctx.clip();

    const jumpThreshold = (maxY - minY) * 1.5;

    seriesList.forEach((s, idx) => {
      const color = palette[idx % palette.length];
      ctx.strokeStyle = color;
      ctx.fillStyle = color;

      if (s.kind === "scatter") {
        for (const pt of s.points) {
          if (!pt) continue;
          ctx.beginPath();
          ctx.arc(toPxX(pt[0]), toPxY(pt[1]), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.lineWidth = 2;
        ctx.beginPath();
        let prevPt = null;
        for (const pt of s.points) {
          if (!pt) { prevPt = null; continue; }

          // Break stroke on vertical asymptotes / huge jumps (e.g. tan(x), 1/x)
          if (prevPt && s.kind === "curve" && Math.abs(pt[1] - prevPt[1]) > jumpThreshold) {
            prevPt = null;
          }

          const cx = toPxX(pt[0]);
          const cy = toPxY(pt[1]);
          if (!prevPt) {
            ctx.moveTo(cx, cy);
          } else {
            ctx.lineTo(cx, cy);
          }
          prevPt = pt;
        }
        ctx.stroke();
      }
    });

    ctx.restore();

    // Live hover crosshair & coordinate readout
    if (
      mousePos &&
      mousePos.x >= px0 && mousePos.x <= px0 + pw &&
      mousePos.y >= py0 && mousePos.y <= py0 + ph
    ) {
      const hx = minX + ((mousePos.x - px0) / pw) * (maxX - minX);
      const hy = maxY - ((mousePos.y - py0) / ph) * (maxY - minY);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mousePos.x, py0);
      ctx.lineTo(mousePos.x, py0 + ph);
      ctx.moveTo(px0, mousePos.y);
      ctx.lineTo(px0 + pw, mousePos.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const readout = `(${hx.toFixed(3)}, ${hy.toFixed(3)})`;
      ctx.font = `11px ${this.fontFamily}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
      ctx.fillText(readout, px0 + pw - ctx.measureText(readout).width - 6, py0 + 4);
    }
  }

  exportPlotPNG(theme, seriesList, plotView = null, width = 1200, height = 700) {
    if (!seriesList || seriesList.length === 0) return;
    const scale = 2;
    const offscreen = document.createElement("canvas");
    offscreen.width = width * scale;
    offscreen.height = height * scale;

    const ctx = offscreen.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
    ctx.fillRect(0, 0, width, height);

    this._drawPlotArea(0, 0, width, height, theme, null, seriesList, plotView, ctx);

    const link = document.createElement("a");
    link.download = `qed-plot-${Date.now()}.png`;
    link.href = offscreen.toDataURL("image/png");
    link.click();
  }

  _drawTutorialMenu(w, h, documents, theme, mousePos, uiState) {
    const lessons = uiState.tutorials ?? [];
    if (lessons.length === 0) return;

    const ctx = this.ctx;
    const headerH = 32;
    const rowH = 44;
    const padY = 4;
    const boxW = Math.min(340, w - 16);
    const boxH = headerH + lessons.length * rowH + padY * 2;

    const boxX = Math.max(
      8,
      Math.min(w - boxW - 8, this.tutorialBtnRight - boxW),
    );
    const boxY = this.topBarHeight + 4;

    this.tutorialBoxRect = { x: boxX, y: boxY, w: boxW, h: boxH };

    ctx.save();

    // Shadow, background & border
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.fillRect(boxX + 3, boxY + 3, boxW, boxH);

    ctx.fillStyle = theme.get("topbarBg") ?? "#060911";
    ctx.fillRect(boxX, boxY, boxW, boxH);

    ctx.strokeStyle = theme.get("accent") ?? "#3b82f6";
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    this.uiHitboxes.push({
      type: "tutorial_popup",
      x: boxX,
      y: boxY,
      w: boxW,
      h: boxH,
    });

    // Header
    ctx.fillStyle = theme.get("tabActiveBg") ?? "#0b0f19";
    ctx.fillRect(boxX + 1, boxY + 1, boxW - 2, headerH - 1);
    ctx.fillStyle = theme.get("border") ?? "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(boxX + 1, boxY + headerH - 1, boxW - 2, 1);

    ctx.font = `bold 11px ${this.fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
    ctx.fillText("QED INTERACTIVE TUTORIAL", boxX + 12, boxY + headerH / 2);

    // Lesson rows
    for (let i = 0; i < lessons.length; i++) {
      const lesson = lessons[i];
      const ry = boxY + headerH + padY + i * rowH;
      const isOpen = documents.has(lesson.id);

      const rowHovered =
        mousePos &&
        mousePos.x >= boxX &&
        mousePos.x <= boxX + boxW &&
        mousePos.y >= ry &&
        mousePos.y <= ry + rowH;

      if (rowHovered) {
        ctx.fillStyle = theme.get("tabHoverBg") ?? "#161f33";
        ctx.fillRect(boxX + 1, ry, boxW - 2, rowH);
      }

      // Number badge
      const badgeX = boxX + 10;
      const badgeY = ry + 11;
      const badgeW = 24;
      const badgeH = 20;
      ctx.fillStyle = isOpen
        ? (theme.get("string") ?? "#a3be8c")
        : (theme.get("accent") ?? "#3b82f6");
      ctx.fillRect(badgeX, badgeY, badgeW, badgeH);

      ctx.font = `bold 11px ${this.fontFamily}`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#0b0f19";
      ctx.fillText(lesson.badge, badgeX + 5, badgeY + badgeH / 2 + 0.5);

      // Title & subtitle
      const textX = badgeX + badgeW + 10;
      const maxTextW = boxW - (textX - boxX) - (isOpen ? 36 : 12);

      ctx.font = `bold 12px ${this.fontFamily}`;
      ctx.fillStyle = theme.get("foreground") ?? "#e6edf3";
      ctx.fillText(lesson.title, textX, ry + 15, maxTextW);

      ctx.font = `11px ${this.fontFamily}`;
      ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.55)";
      ctx.fillText(lesson.subtitle, textX, ry + 31, maxTextW);

      this.uiHitboxes.push({
        type: "tutorial_item",
        id: lesson.id,
        x: boxX,
        y: ry,
        w: boxW,
        h: rowH,
      });

      // Reset icon ('↺') if the lesson tab is already open
      if (isOpen) {
        const resetSize = 22;
        const resetX = boxX + boxW - resetSize - 8;
        const resetY = ry + (rowH - resetSize) / 2;
        const resetHovered =
          mousePos &&
          mousePos.x >= resetX &&
          mousePos.x <= resetX + resetSize &&
          mousePos.y >= resetY &&
          mousePos.y <= resetY + resetSize;

        if (resetHovered) {
          ctx.fillStyle = "rgba(255, 203, 107, 0.22)";
          ctx.fillRect(resetX, resetY, resetSize, resetSize);
          ctx.fillStyle = theme.get("literal") ?? "#ffcb6b";
        } else {
          ctx.fillStyle = theme.get("gutter") ?? "rgba(255, 255, 255, 0.55)";
        }

        ctx.font = `14px ${this.fontFamily}`;
        ctx.fillText("↺", resetX + 5, resetY + resetSize / 2 + 0.5);

        this.uiHitboxes.push({
          type: "tutorial_reset",
          id: lesson.id,
          x: resetX,
          y: resetY,
          w: resetSize,
          h: resetSize,
        });
      }
    }

    ctx.restore();
  }
}
