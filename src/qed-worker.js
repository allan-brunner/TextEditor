import { analyze } from "./qed/core/analyzer.js";
import { tokenize } from "./qed/core/lexer.js";
import { Parser } from "./qed/core/parser.js";
import { Compiler } from "./qed/compiler/compiler.js";
import { VM, RuntimeError } from "./qed/vm/vm.js";

self.onmessage = (e) => {
  const { entryFile, files, maxSteps = 5_000_000_000 } = e.data;
  const source = files[entryFile] ?? "";

  const moduleLoader = (importPath) => {
    const modSrc = files[importPath] ?? files[`${importPath}.qed`];
    if (modSrc === undefined) return undefined;
    return new Parser(tokenize(modSrc)).parseProgram();
  };

  const result = analyze(source, { file: entryFile, moduleLoader });
  if (!result.ok) {
    self.postMessage({ type: "diagnostics", diagnostics: result.diagnostics });
    return;
  }

  let outBuffer = "";
  let lastFlush = performance.now();

  const flushStdout = () => {
    if (outBuffer.length === 0) return;
    self.postMessage({ type: "stdout", text: outBuffer });
    outBuffer = "";
    lastFlush = performance.now();
  };

  const dirtyFiles = new Set();
  let lastFileFlush = performance.now();

  const flushFiles = () => {
    if (dirtyFiles.size === 0) return;
    for (const filePath of dirtyFiles) {
      self.postMessage({
        type: "file_write",
        path: filePath,
        content: files[filePath],
      });
    }
    dirtyFiles.clear();
    lastFileFlush = performance.now();
  };

  const normalizePath = (p) => String(p).trim().replace(/^\.\//, "");

  const startTime = performance.now();

  try {
    const proto = new Compiler().compileProgram(
      result.ast,
      false,
      result
    );

    const vm = new VM({
      maxSteps,
      stdout: (text) => {
        outBuffer += text;
        if (outBuffer.length >= 4096 || performance.now() - lastFlush >= 33) {
          flushStdout();
        }
      },
      onPlot: (command) => self.postMessage({ type: "plot", command }),
      readFile: (filePath) => files[normalizePath(filePath)],
      writeFile: (filePath, content, append) => {
        const clean = normalizePath(filePath);
        if (!clean) throw new Error("File path cannot be empty.");
        files[clean] = append ? `${files[clean] ?? ""}${content}` : content;
        dirtyFiles.add(clean);
        if (performance.now() - lastFileFlush >= 50) {
          flushFiles();
        }
      },
    });

    vm.run(proto);
    flushStdout();
    flushFiles();

    self.postMessage({
      type: "done",
      durationMs: Math.round(performance.now() - startTime),
    });
  } catch (err) {
    flushStdout();
    flushFiles();
    if (err instanceof RuntimeError) {
      self.postMessage({
        type: "runtime_error",
        diagnostic: err.toDiagnostic(entryFile),
      });
    } else {
      self.postMessage({
        type: "internal_error",
        message: err?.message ?? String(err),
      });
    }
  }
};
