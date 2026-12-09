import { tokenize } from "./lexer.js";
import { Parser } from "./parser.js";
import { TypeChecker } from "./typechecker.js";
import { QEDError } from "./diagnostics.js";
export function analyze(source, options = {}) {
    const diagnostics = [];
    let tokens = [];
    try {
        tokens = tokenize(source);
    }
    catch (err) {
        if (err instanceof QEDError) {
            diagnostics.push(err.toDiagnostic(options.file));
            return { ok: false, tokens, ast: [], exprTypes: new Map(), resolvedNames: new Map(), resolvedOperators: new Map(), diagnostics, modules: new Map(), coercions: new Map(), structTraits: new Map() };
        }
        throw err;
    }
    const parsed = new Parser(tokens).parseProgram();
    for (const d of parsed.diagnostics) {
        diagnostics.push(options.file ? { ...d, file: options.file } : d);
    }
    const checker = new TypeChecker({ moduleLoader: options.moduleLoader });
    const typeDiags = checker.checkProgram(parsed.stmts);
    for (const d of typeDiags) {
        diagnostics.push(options.file ? { ...d, file: options.file } : d);
    }
    return {
        ok: diagnostics.length === 0,
        tokens,
        ast: parsed.stmts,
        exprTypes: checker.exprTypes,
        resolvedNames: checker.resolvedNames,
        resolvedOperators: checker.resolvedOperators,
        diagnostics,
        modules: checker.loadedModules,
        coercions: checker.coercions,
        structTraits: checker.getStructTraits()
    };
}
