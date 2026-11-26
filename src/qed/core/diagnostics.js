export class QEDError extends Error {
    phase;
    rawMessage;
    line;
    column;
    length;
    constructor(phase, message, line = 1, column = 1, length = 1, formattedMessage) {
        super(formattedMessage ?? `${phase} error at ${line}:${column}: ${message}`);
        this.phase = phase;
        this.rawMessage = message;
        this.line = line;
        this.column = column;
        this.length = Math.max(1, length);
    }
    toDiagnostic(file) {
        return {
            phase: this.phase,
            severity: "error",
            message: this.rawMessage,
            line: this.line,
            column: this.column,
            length: this.length,
            ...(file !== undefined ? { file } : {}),
        };
    }
}
export class LexerError extends QEDError {
    constructor(message, line, column, length = 1) {
        super("lexer", message, line, column, length, message);
    }
}
export class ParseError extends QEDError {
    constructor(message, token, formatted) {
        super("parser", message, token.line, token.column, Math.max(1, token.lexeme.length), formatted ?? `Parse error at ${token.line}:${token.column} ('${token.lexeme}'): ${message}`);
    }
}
export class TypeCheckError extends QEDError {
    token;
    constructor(message, token) {
        const loc = token ? ` at ${token.line}:${token.column}` : "";
        super("typechecker", message, token?.line ?? 1, token?.column ?? 1, Math.max(1, token?.lexeme.length ?? 1), `Type error${loc}: ${message}`);
        this.token = token;
    }
}
