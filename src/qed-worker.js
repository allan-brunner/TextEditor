import { analyze } from "./qed/core/analyzer.js";
import { tokenize } from "./qed/core/lexer.js";
import { Parser } from "./qed/core/parser.js";
import { Compiler } from "./qed/compiler/compiler.js";
import { VM, RuntimeError } from "./qed/vm/vm.js";

self.onmessage = (e) => {
  const { entryFile, files, maxSteps = 500_000_000 } = e.data;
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

  const startTime = performance.now();

  try {
    const proto = new Compiler().compileProgram(
      result.ast,
      false,
      result.exprTypes,
      result.modules,
      result.resolvedNames,
      result.structTraits,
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
      readFile: (filePath) => files[filePath],
    });

    vm.run(proto);
    flushStdout();

    self.postMessage({
      type: "done",
      durationMs: Math.round(performance.now() - startTime),
    });
  } catch (err) {
    flushStdout();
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
