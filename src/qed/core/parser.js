import { TokenType } from "./token.js";
import { tokenize } from "./lexer.js";
import { LexerError, ParseError } from "./diagnostics.js";
var Precedence;
(function (Precedence) {
    Precedence[Precedence["LOGIC_OR"] = 1] = "LOGIC_OR";
    Precedence[Precedence["LOGIC_AND"] = 2] = "LOGIC_AND";
    Precedence[Precedence["EQUALITY"] = 3] = "EQUALITY";
    Precedence[Precedence["ORDER"] = 4] = "ORDER";
    Precedence[Precedence["BITWISE_OR"] = 5] = "BITWISE_OR";
    Precedence[Precedence["BITWISE_XOR"] = 6] = "BITWISE_XOR";
    Precedence[Precedence["BITWISE_AND"] = 7] = "BITWISE_AND";
    Precedence[Precedence["SHIFT"] = 8] = "SHIFT";
    Precedence[Precedence["ADDITIVE"] = 9] = "ADDITIVE";
    Precedence[Precedence["MULTIPLICATIVE"] = 10] = "MULTIPLICATIVE";
    Precedence[Precedence["UNARY"] = 11] = "UNARY";
    Precedence[Precedence["IMPLICIT_MUL"] = 12] = "IMPLICIT_MUL";
    Precedence[Precedence["POWER"] = 13] = "POWER";
})(Precedence || (Precedence = {}));
export class Parser {
    tokens;
    current = 0;
    allowLambda = true;
    allowBraceInit = true;
    constructor(tokens) {
        this.tokens = tokens;
    }
    // Cursor navigation helpers
    peek() {
        return this.tokens[this.current];
    }
    peekNext() {
        return this.tokens[this.current + 1] ?? this.tokens[this.tokens.length - 1];
    }
    withLambdaAllowed(allowed, fn) {
        const prev = this.allowLambda;
        this.allowLambda = allowed;
        try {
            return fn();
        }
        finally {
            this.allowLambda = prev;
        }
    }
    withBraceInitAllowed(allowed, fn) {
        const prev = this.allowBraceInit;
        this.allowBraceInit = allowed;
        try {
            return fn();
        }
        finally {
            this.allowBraceInit = prev;
        }
    }
    previous() {
        return this.tokens[this.current - 1];
    }
    isAtEnd() {
        return this.peek().type === TokenType.EOF;
    }
    advance() {
        if (!this.isAtEnd())
            this.current++;
        return this.previous();
    }
    check(type) {
        if (this.isAtEnd())
            return false;
        return this.peek().type === type;
    }
    match(...types) {
        for (const type of types) {
            if (this.check(type)) {
                this.advance();
                return true;
            }
        }
        return false;
    }
    matchOperatorName() {
        const first = this.peek();
        const second = this.peekNext();
        if (first.type === TokenType.LESS) {
            if (second.type === TokenType.EQUAL && this.isAdjacent(first, second)) {
                this.advance();
                this.advance();
                return { ...first, type: TokenType.LESS_EQUAL, lexeme: "<=" };
            }
            if (second.type === TokenType.LESS && this.isAdjacent(first, second)) {
                this.advance();
                this.advance();
                return { ...first, type: TokenType.LESS_LESS, lexeme: "<<" };
            }
            return this.advance();
        }
        if (first.type === TokenType.GREATER) {
            if (second.type === TokenType.EQUAL && this.isAdjacent(first, second)) {
                this.advance();
                this.advance();
                return { ...first, type: TokenType.GREATER_EQUAL, lexeme: ">=" };
            }
            if (second.type === TokenType.GREATER && this.isAdjacent(first, second)) {
                this.advance();
                this.advance();
                return { ...first, type: TokenType.GREATER_GREATER, lexeme: ">>" };
            }
            return this.advance();
        }
        switch (first.type) {
            case TokenType.PLUS:
            case TokenType.MINUS:
            case TokenType.STAR:
            case TokenType.SLASH:
            case TokenType.DIV:
            case TokenType.PERCENT:
            case TokenType.STAR_STAR:
            case TokenType.CROSS:
            case TokenType.UNION:
            case TokenType.INTER:
            case TokenType.BACKSLASH:
            case TokenType.AMP:
            case TokenType.PIPE:
            case TokenType.CARET:
            case TokenType.TILDE:
            case TokenType.BANG:
            case TokenType.EQUAL_EQUAL:
            case TokenType.BANG_EQUAL:
            case TokenType.TILDE_EQUAL:
                return this.advance();
            default:
                return undefined;
        }
    }
    consume(type, message) {
        if (this.check(type))
            return this.advance();
        const tok = this.peek();
        throw new ParseError(message, tok);
    }
    consumeContextual(keyword, message) {
        if (this.check(TokenType.IDENT) && this.peek().lexeme === keyword) {
            return this.advance();
        }
        throw new ParseError(message, this.peek());
    }
    isAdjacent(first, second) {
        return (first.line === second.line &&
            first.column + first.lexeme.length === second.column);
    }
    isAssignTarget(expr) {
        return (expr.kind === "Identifier" ||
            expr.kind === "MemberAccess" ||
            expr.kind === "Index");
    }
    parseExprWhile(parse, separator, first) {
        const exprs = first !== undefined ? [first] : [];
        if (first === undefined) {
            exprs.push(parse());
        }
        while (this.match(separator)) {
            exprs.push(parse());
        }
        return exprs;
    }
    parseProgram() {
        const stmts = [];
        const diagnostics = [];
        while (!this.isAtEnd()) {
            const before = this.current;
            try {
                const stmt = this.parseStatement();
                if (stmt.kind === "ExprStmt" &&
                    !stmt.hasSemicolon &&
                    !this.endsWithBlock(stmt.expr) &&
                    !this.isAtEnd()) {
                    const tok = this.peek();
                    throw new ParseError("Expected ';' after expression.", tok);
                }
                stmts.push(stmt);
            }
            catch (err) {
                if (err instanceof ParseError) {
                    diagnostics.push(err.toDiagnostic());
                }
                else {
                    throw err;
                }
                this.synchronize(before);
            }
        }
        return { stmts, diagnostics };
    }
    synchronize(startPos) {
        if (this.current === startPos && !this.isAtEnd()) {
            this.advance();
        }
        while (!this.isAtEnd()) {
            if (this.previous().type === TokenType.SEMICOLON)
                return;
            if (this.previous().type === TokenType.RIGHT_BRACE)
                return;
            if (this.isStatementStart())
                return;
            this.advance();
        }
    }
    parseStatement() {
        if (this.match(TokenType.PUBLIC, TokenType.PRIVATE, TokenType.STATIC, TokenType.MUTATING)) {
            const tok = this.previous();
            throw new ParseError(`Modifier '${tok.lexeme}' can only be used on struct or trait members.`, tok);
        }
        if (this.match(TokenType.LET)) {
            return this.parseVarDecl(false);
        }
        if (this.match(TokenType.CONST)) {
            return this.parseVarDecl(true);
        }
        if (this.match(TokenType.IMPORT)) {
            return this.parseImportDecl();
        }
        if (this.match(TokenType.STRUCT)) {
            return this.parseStructDecl();
        }
        if (this.match(TokenType.TRAIT)) {
            return this.parseTraitDecl();
        }
        if (this.match(TokenType.ENUM)) {
            return this.parseEnumDecl();
        }
        if (this.match(TokenType.FUNC)) {
            return this.parseFuncDecl();
        }
        if (this.match(TokenType.CONTINUE)) {
            return this.parseContinueStmt();
        }
        if (this.match(TokenType.BREAK)) {
            return this.parseBreakStmt();
        }
        if (this.match(TokenType.THROW)) {
            return this.parseThrowStmt();
        }
        if (this.match(TokenType.RETURN)) {
            return this.parseReturnStmt();
        }
        return this.parseExprStmt();
    }
    parseImportDecl() {
        const path = this.consume(TokenType.STRING_LIT, 'Expected string after import.');
        this.consume(TokenType.SEMICOLON, "Expected ';' after import statement.");
        return { kind: "ImportDecl", path };
    }
    parseContinueStmt() {
        const token = this.previous();
        this.consume(TokenType.SEMICOLON, "Expected ';' after 'continue'.");
        return { kind: "ContinueStmt", token };
    }
    parseBreakStmt() {
        const token = this.previous();
        if (this.match(TokenType.SEMICOLON)) {
            return { kind: "BreakStmt", token };
        }
        const returned = this.parseExpression();
        this.consume(TokenType.SEMICOLON, "Expected ';' after break statement.");
        return { kind: "BreakStmt", returned, token };
    }
    parseThrowStmt() {
        const token = this.previous();
        const value = this.parseExpression();
        this.consume(TokenType.SEMICOLON, "Expected ';' after throw statement.");
        return { kind: "ThrowStmt", value, token };
    }
    parseReturnStmt() {
        const token = this.previous();
        if (this.match(TokenType.SEMICOLON)) {
            return { kind: "ReturnStmt", token };
        }
        const returned = this.parseExpression();
        this.consume(TokenType.SEMICOLON, "Expected ';' after return statement.");
        return { kind: "ReturnStmt", returned, token };
    }
    parseStructDecl() {
        const docComment = this.previous().docComment;
        const identifier = this.consume(TokenType.IDENT, "Expected identifier after 'struct'.");
        const traits = [];
        if (this.match(TokenType.COLON)) {
            traits.push(this.consume(TokenType.IDENT, "Expected trait name after ':'."));
            while (this.match(TokenType.COMMA)) {
                traits.push(this.consume(TokenType.IDENT, "Expected trait name after ','."));
            }
        }
        this.consume(TokenType.LEFT_BRACE, "Expected '{' after struct declaration.");
        if (this.match(TokenType.RIGHT_BRACE)) {
            return { kind: "StructDecl", identifier, traits, members: [], docComment };
        }
        const members = [];
        while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
            members.push(this.parseMemberDecl());
        }
        this.consume(TokenType.RIGHT_BRACE, "Expected '}' after struct body.");
        return { kind: "StructDecl", identifier, traits, members, docComment };
    }
    parseTraitDecl() {
        const docComment = this.previous().docComment;
        const identifier = this.consume(TokenType.IDENT, "Expected identifier after 'trait'.");
        const parents = [];
        if (this.match(TokenType.COLON)) {
            do {
                parents.push(this.consume(TokenType.IDENT, "Expected parent trait name after ':'."));
            } while (this.match(TokenType.COMMA));
        }
        this.consume(TokenType.LEFT_BRACE, "Expected '{' after trait header.");
        const methods = [];
        while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
            let leadingDoc;
            let isMutating = false;
            if (this.match(TokenType.MUTATING)) {
                isMutating = true;
                leadingDoc = this.previous().docComment;
            }
            const funcTok = this.consume(TokenType.FUNC, "Expected 'func' or 'mutating func' in trait body.");
            const mDoc = leadingDoc ?? funcTok.docComment;
            const mName = this.consume(TokenType.IDENT, "Expected method name in trait.");
            let params = [];
            const hasParens = this.match(TokenType.LEFT_PAREN);
            if (hasParens && !this.match(TokenType.RIGHT_PAREN)) {
                params = this.withLambdaAllowed(true, () => this.parseExprWhile(() => {
                    const isInout = this.match(TokenType.INOUT);
                    const name = this.consume(TokenType.IDENT, "Expected parameter name.");
                    let typeAnnotation;
                    if (this.match(TokenType.COLON))
                        typeAnnotation = this.parseType();
                    return { name, typeAnnotation, ...(isInout ? { isInout: true } : {}) };
                }, TokenType.COMMA));
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after trait method parameters.");
            }
            let returnType;
            if (this.match(TokenType.COLON))
                returnType = this.parseType();
            let throwsType;
            if (this.match(TokenType.THROWS))
                throwsType = this.parseType();
            this.consume(TokenType.SEMICOLON, "Expected ';' after trait method signature.");
            methods.push({ docComment: mDoc, identifier: mName, hasParens, isMutating, params, returnType, throwsType });
        }
        this.consume(TokenType.RIGHT_BRACE, "Expected '}' after trait body.");
        return { kind: "TraitDecl", identifier, parents, methods, docComment };
    }
    parseMemberDecl() {
        let visibility = "public";
        let setVisibility;
        let isStatic = false;
        let isMutating = false;
        let leadingDoc;
        const grabDoc = (tok) => {
            if (leadingDoc === undefined)
                leadingDoc = tok.docComment;
        };
        if (this.match(TokenType.PUBLIC)) {
            grabDoc(this.previous());
            visibility = "public";
            if (this.check(TokenType.PRIVATE) && this.peekNext().type === TokenType.LEFT_PAREN) {
                this.advance();
                this.advance();
                this.consumeContextual("set", "Expected 'set' inside 'private(...)'.");
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after 'set'.");
                setVisibility = "private";
            }
        }
        else if (this.match(TokenType.PRIVATE)) {
            grabDoc(this.previous());
            if (this.match(TokenType.LEFT_PAREN)) {
                this.consumeContextual("set", "Expected 'set' inside 'private(...)'.");
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after 'set'.");
                visibility = "public";
                setVisibility = "private";
            }
            else {
                visibility = "private";
                setVisibility = "private";
            }
        }
        if (this.check(TokenType.PUBLIC) || this.check(TokenType.PRIVATE)) {
            const dup = this.peek();
            throw new ParseError(`Duplicate visibility modifier '${dup.lexeme}'.`, dup);
        }
        if (this.match(TokenType.STATIC)) {
            grabDoc(this.previous());
            isStatic = true;
        }
        else if (this.match(TokenType.MUTATING)) {
            grabDoc(this.previous());
            isMutating = true;
        }
        if (this.check(TokenType.STATIC) || this.check(TokenType.MUTATING)) {
            const tok = this.peek();
            throw new ParseError(`Conflicting or duplicate modifier '${tok.lexeme}'.`, tok);
        }
        if (this.match(TokenType.LET)) {
            if (isMutating) {
                throw new ParseError("'mutating' can only be used on methods, not fields.", this.previous());
            }
            return this.parseVarDecl(false, {
                visibility,
                setVisibility: setVisibility ?? visibility,
                isStatic,
                leadingDoc,
                allowUninitialized: !isStatic,
            });
        }
        if (this.match(TokenType.CONST)) {
            if (isMutating) {
                throw new ParseError("'mutating' can only be used on methods, not fields.", this.previous());
            }
            if (setVisibility === "private" && visibility === "public") {
                throw new ParseError("'private(set)' cannot be used on 'const' fields.", this.previous());
            }
            return this.parseVarDecl(true, {
                visibility,
                setVisibility: visibility,
                isStatic,
                leadingDoc,
                allowUninitialized: !isStatic,
            });
        }
        if (this.match(TokenType.FUNC)) {
            if (setVisibility === "private" && visibility === "public") {
                throw new ParseError("'private(set)' can only be used on 'let' fields.", this.previous());
            }
            return this.parseFuncDecl({ visibility, isStatic, isMutating, leadingDoc });
        }
        const tok = this.peek();
        throw new ParseError("Expected 'let', 'const', or 'func' in struct body.", tok);
    }
    parseFuncDecl(opts) {
        const docComment = opts?.leadingDoc ?? this.previous().docComment;
        const opToken = !this.check(TokenType.IDENT) ? this.matchOperatorName() : undefined;
        const isOperator = opToken !== undefined;
        if (isOperator && !opts?.isStatic) {
            throw new ParseError("Operator overloads must be declared as 'static func' inside a struct or enum.", opToken);
        }
        const identifier = opToken ?? this.consume(TokenType.IDENT, "Expected identifier after 'func'.");
        let params = [];
        const hasParens = this.match(TokenType.LEFT_PAREN);
        if (isOperator && !hasParens) {
            throw new ParseError(`Operator '${identifier.lexeme}' must declare parameter parentheses '()'.`, identifier);
        }
        if (hasParens) {
            if (!this.match(TokenType.RIGHT_PAREN)) {
                params = this.withLambdaAllowed(true, () => this.parseExprWhile(() => {
                    const isInout = this.match(TokenType.INOUT);
                    const name = this.consume(TokenType.IDENT, "Expected parameter name.");
                    let typeAnnotation;
                    if (this.match(TokenType.COLON))
                        typeAnnotation = this.parseType();
                    return { name, typeAnnotation, ...(isInout ? { isInout: true } : {}) };
                }, TokenType.COMMA));
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after function parameters list.");
            }
        }
        let returnType;
        if (this.match(TokenType.COLON)) {
            returnType = this.parseType();
        }
        let throwsType;
        if (this.match(TokenType.THROWS)) {
            throwsType = this.parseType();
        }
        let body;
        if (this.match(TokenType.LEFT_BRACE)) {
            body = this.parseBlock();
        }
        else {
            this.consume(TokenType.FAT_ARROW, "Expected '{' or '=>' after function declaration.");
            body = this.parseExpression();
            this.consume(TokenType.SEMICOLON, "Expected ';' after function declaration with '=>'.");
        }
        return {
            kind: "FuncDecl",
            ...(isOperator ? { isOperator: true } : {}),
            identifier,
            hasParens,
            params,
            body,
            returnType,
            throwsType,
            docComment,
            ...(opts?.visibility ? { visibility: opts.visibility } : {}),
            ...(opts?.isStatic ? { isStatic: opts.isStatic } : {}),
            ...(opts?.isMutating ? { isMutating: opts.isMutating } : {}),
        };
    }
    parseDestructTarget() {
        if (this.match(TokenType.LEFT_PAREN)) {
            const lparen = this.previous();
            const elements = [];
            if (!this.check(TokenType.RIGHT_PAREN)) {
                do {
                    if (this.check(TokenType.RIGHT_PAREN))
                        break;
                    elements.push(this.parseDestructTarget());
                } while (this.match(TokenType.COMMA));
            }
            this.consume(TokenType.RIGHT_PAREN, "Expected ')' after destructuring pattern.");
            if (elements.length < 2) {
                throw new ParseError("Tuple destructuring must have at least 2 elements.", lparen);
            }
            return { kind: "DestructTuple", elements, token: lparen };
        }
        if (this.match(TokenType.UNDERLINE)) {
            return { kind: "DestructWildcard", token: this.previous() };
        }
        const name = this.consume(TokenType.IDENT, "Expected variable name or '_' in destructuring pattern.");
        return { kind: "DestructIdent", name };
    }
    parseVarDecl(isConst, opts) {
        const keywordTok = this.previous();
        const docComment = opts?.leadingDoc ?? keywordTok.docComment;
        const keyword = isConst ? "const" : "let";
        if (this.check(TokenType.LEFT_PAREN)) {
            if (opts) {
                throw new ParseError("Tuple destructuring is not allowed in struct or enum fields.", this.peek());
            }
            const target = this.parseDestructTarget();
            let typeAnnotation;
            if (this.match(TokenType.COLON)) {
                typeAnnotation = this.parseType();
            }
            this.consume(TokenType.EQUAL, "Destructuring declaration requires an initializer '='.");
            const initializer = this.parseExpression();
            this.consume(TokenType.SEMICOLON, "Expected ';' after destructuring declaration.");
            return { kind: "DestructDecl", isConst, target, typeAnnotation, initializer, token: keywordTok };
        }
        const name = this.consume(TokenType.IDENT, `Expected identifier after '${keyword}'.`);
        let typeAnnotation;
        if (this.match(TokenType.COLON)) {
            typeAnnotation = this.parseType();
        }
        let initializer;
        if (opts?.allowUninitialized && this.match(TokenType.SEMICOLON)) {
            if (!typeAnnotation) {
                throw new ParseError(`Uninitialized field '${name.lexeme}' requires an explicit type annotation.`, name);
            }
        }
        else {
            this.consume(TokenType.EQUAL, `Expected '=' after variable name in '${keyword}' declaration.`);
            initializer = this.parseExpression();
            this.consume(TokenType.SEMICOLON, "Expected ';' after variable declaration.");
        }
        return {
            kind: "VarDecl",
            docComment,
            isConst,
            name,
            typeAnnotation,
            initializer,
            ...(opts?.visibility ? { visibility: opts.visibility } : {}),
            ...(opts?.setVisibility ? { setVisibility: opts.setVisibility } : {}),
            ...(opts?.isStatic ? { isStatic: opts.isStatic } : {}),
        };
    }
    parseEnumDecl() {
        const docComment = this.previous().docComment;
        const identifier = this.consume(TokenType.IDENT, "Expected identifier after 'enum'.");
        const traits = [];
        if (this.match(TokenType.COLON)) {
            do {
                traits.push(this.consume(TokenType.IDENT, "Expected trait name after ':'."));
            } while (this.match(TokenType.COMMA));
        }
        this.consume(TokenType.LEFT_BRACE, "Expected '{' after enum declaration.");
        const variants = [];
        const members = [];
        while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
            if (this.check(TokenType.IDENT)) {
                const name = this.advance();
                const vDoc = name.docComment;
                const fields = [];
                const hasFields = this.match(TokenType.LEFT_BRACE);
                if (hasFields) {
                    while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
                        const fName = this.consume(TokenType.IDENT, "Expected field name in enum variant.");
                        this.consume(TokenType.COLON, "Expected ':' and type after enum variant field name.");
                        const typeAnnotation = this.parseType();
                        fields.push({ name: fName, typeAnnotation });
                        if (!this.match(TokenType.COMMA))
                            break;
                    }
                    this.consume(TokenType.RIGHT_BRACE, "Expected '}' after enum variant fields.");
                    if (fields.length === 0) {
                        throw new ParseError(`Enum variant '${name.lexeme}' has empty '{}'; omit braces for a unit variant.`, name);
                    }
                }
                variants.push({ docComment: vDoc, name, fields, hasFields });
                if (!this.match(TokenType.COMMA) && this.check(TokenType.IDENT)) {
                    throw new ParseError("Expected ',' between enum variants.", this.peek());
                }
            }
            else {
                const member = this.parseMemberDecl();
                if (member.kind === "VarDecl" && !member.isStatic) {
                    throw new ParseError("Enums cannot declare instance fields; put data in variants or mark the field 'static'.", member.name);
                }
                if (member.kind === "FuncDecl" && member.isMutating) {
                    throw new ParseError("Enum methods cannot be marked 'mutating'.", member.identifier);
                }
                if (member.kind === "FuncDecl" && member.identifier.lexeme === "init") {
                    throw new ParseError("Enums cannot declare 'init' constructors.", member.identifier);
                }
                members.push(member);
            }
        }
        this.consume(TokenType.RIGHT_BRACE, "Expected '}' after enum body.");
        return { kind: "EnumDecl", identifier, traits, variants, members, docComment };
    }
    matchPrimitiveTypeToken() {
        return this.match(TokenType.TYPE_BIGINT, TokenType.TYPE_INT, TokenType.TYPE_FLOAT, TokenType.TYPE_DOUBLE, TokenType.TYPE_COMPLEX, TokenType.TYPE_BOOLEAN, TokenType.TYPE_STRING, TokenType.TYPE_VOID);
    }
    parseType() {
        const base = this.parseBaseType();
        const optional = base.optional || this.match(TokenType.QUESTION);
        return { ...base, optional };
    }
    parseBaseType() {
        if (this.match(TokenType.LEFT_PAREN)) {
            const params = [];
            const inoutParams = [];
            if (!this.check(TokenType.RIGHT_PAREN)) {
                do {
                    const isInout = this.match(TokenType.INOUT);
                    params.push(this.parseType());
                    inoutParams.push(isInout);
                } while (this.match(TokenType.COMMA));
            }
            this.consume(TokenType.RIGHT_PAREN, "Expected ')' after function type parameters.");
            const hasInout = inoutParams.some(Boolean);
            if (params.length === 1 && !hasInout && !this.check(TokenType.THIN_ARROW)) {
                return params[0];
            }
            if (params.length >= 2 && !hasInout && !this.check(TokenType.THIN_ARROW)) {
                return { kind: "TupleType", elements: params, optional: false };
            }
            this.consume(TokenType.THIN_ARROW, "Expected '->' after function type params.");
            const returnType = this.parseType();
            let throwsType;
            if (this.match(TokenType.THROWS))
                throwsType = this.parseType();
            return {
                kind: "FuncType",
                params,
                ...(hasInout ? { inoutParams } : {}),
                returnType,
                throwsType,
                optional: false,
            };
        }
        if (this.match(TokenType.TYPE_MAP)) {
            const name = this.previous();
            let typeParams = [];
            if (this.match(TokenType.LESS)) {
                const keyType = this.parseType();
                this.consume(TokenType.COMMA, "Expected ',' between Map key and value types.");
                const valueType = this.parseType();
                this.consume(TokenType.GREATER, "Expected '>' after Map type parameters.");
                typeParams = [keyType, valueType];
            }
            return { kind: "NamedType", name, typeParams, optional: false };
        }
        if (this.match(TokenType.TYPE_LIST, TokenType.TYPE_SET, TokenType.TYPE_DEQUE, TokenType.TYPE_HEAP, TokenType.TYPE_VECTOR, TokenType.TYPE_MATRIX)) {
            const name = this.previous();
            let typeParams = [];
            if (this.match(TokenType.LESS)) {
                typeParams = [this.parseType()];
                this.consume(TokenType.GREATER, "Expected '>' after type parameter.");
            }
            return { kind: "NamedType", name, typeParams, optional: false };
        }
        if (this.matchPrimitiveTypeToken() || this.match(TokenType.NONE, TokenType.IDENT)) {
            return { kind: "NamedType", name: this.previous(), typeParams: [], optional: false };
        }
        const tok = this.peek();
        throw new ParseError(`Expected a type, got '${tok.lexeme}'.`, tok);
    }
    isStatementStart() {
        return (this.check(TokenType.LET) ||
            this.check(TokenType.CONST) ||
            this.check(TokenType.FUNC) ||
            this.check(TokenType.STRUCT) ||
            this.check(TokenType.TRAIT) ||
            this.check(TokenType.ENUM) ||
            this.check(TokenType.IMPORT) ||
            this.check(TokenType.RETURN) ||
            this.check(TokenType.BREAK) ||
            this.check(TokenType.THROW) ||
            this.check(TokenType.CONTINUE));
    }
    endsWithBlock(expr) {
        switch (expr.kind) {
            case "Block":
            case "Match":
            case "Try":
                return true;
            case "While":
            case "For":
                return this.endsWithBlock(expr.block);
            case "If":
                return expr.fail
                    ? this.endsWithBlock(expr.fail)
                    : this.endsWithBlock(expr.success);
            default:
                return false;
        }
    }
    parseExprStmt() {
        const expr = this.parseExpression();
        const hasSemicolon = this.match(TokenType.SEMICOLON);
        return { kind: "ExprStmt", expr, hasSemicolon };
    }
    parseBlockBody(token, firstStmt) {
        const statements = [];
        const unreachable = [];
        let returnExpr = undefined;
        let terminated = false;
        const addStatement = (stmt) => {
            if (terminated) {
                unreachable.push(stmt);
                return;
            }
            if (stmt.kind === "ThrowStmt" ||
                stmt.kind === "ReturnStmt" ||
                stmt.kind === "BreakStmt" ||
                stmt.kind === "ContinueStmt") {
                statements.push(stmt);
                terminated = true;
                return;
            }
            if (stmt.kind === "ExprStmt" && !stmt.hasSemicolon && !this.endsWithBlock(stmt.expr)) {
                returnExpr = stmt.expr;
                terminated = true;
                return;
            }
            statements.push(stmt);
        };
        if (firstStmt) {
            addStatement(firstStmt);
        }
        while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
            addStatement(this.parseStatement());
        }
        this.consume(TokenType.RIGHT_BRACE, "Expected '}' after block.");
        if (!terminated && statements.length > 0) {
            const last = statements[statements.length - 1];
            if (last.kind === "ExprStmt" && !last.hasSemicolon) {
                returnExpr = last.expr;
                statements.pop();
            }
        }
        return {
            kind: "Block",
            statements,
            ...(returnExpr !== undefined ? { returnExpr } : {}),
            ...(unreachable.length > 0 ? { unreachable } : {}),
            token,
        };
    }
    parseBlock() {
        const token = this.previous();
        return this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseBlockBody(token)));
    }
    parseExpression() {
        return this.parseAssignment();
    }
    matchCompoundAssignOp() {
        const first = this.peek();
        const singleMap = {
            [TokenType.PLUS_EQUAL]: { type: TokenType.PLUS, lexeme: "+" },
            [TokenType.MINUS_EQUAL]: { type: TokenType.MINUS, lexeme: "-" },
            [TokenType.STAR_EQUAL]: { type: TokenType.STAR, lexeme: "*" },
            [TokenType.SLASH_EQUAL]: { type: TokenType.SLASH, lexeme: "/" },
            [TokenType.PERCENT_EQUAL]: { type: TokenType.PERCENT, lexeme: "%" },
            [TokenType.STAR_STAR_EQUAL]: { type: TokenType.STAR_STAR, lexeme: "**" },
            [TokenType.AMP_EQUAL]: { type: TokenType.AMP, lexeme: "&" },
            [TokenType.PIPE_EQUAL]: { type: TokenType.PIPE, lexeme: "|" },
            [TokenType.CARET_EQUAL]: { type: TokenType.CARET, lexeme: "^" },
        };
        const mapped = singleMap[first.type];
        if (mapped) {
            this.advance();
            return {
                operator: { ...first, type: mapped.type, lexeme: mapped.lexeme },
                assignToken: first,
            };
        }
        const second = this.peekNext();
        // div=
        if (first.type === TokenType.DIV && second.type === TokenType.EQUAL && this.isAdjacent(first, second)) {
            this.advance();
            this.advance();
            return {
                operator: first,
                assignToken: { ...first, lexeme: "div=" },
            };
        }
        // <<= and >>=
        const third = this.tokens[this.current + 2];
        if (third &&
            third.type === TokenType.EQUAL &&
            this.isAdjacent(first, second) &&
            this.isAdjacent(second, third)) {
            if (first.type === TokenType.LESS && second.type === TokenType.LESS) {
                this.advance();
                this.advance();
                this.advance();
                return {
                    operator: { ...first, type: TokenType.LESS_LESS, lexeme: "<<" },
                    assignToken: { ...first, lexeme: "<<=" },
                };
            }
            if (first.type === TokenType.GREATER && second.type === TokenType.GREATER) {
                this.advance();
                this.advance();
                this.advance();
                return {
                    operator: { ...first, type: TokenType.GREATER_GREATER, lexeme: ">>" },
                    assignToken: { ...first, lexeme: ">>=" },
                };
            }
        }
        return undefined;
    }
    parseAssignment() {
        if (this.allowLambda) {
            const lambda = this.tryParseLambda();
            if (lambda)
                return lambda;
        }
        let expr = this.parseTernary();
        if (this.match(TokenType.EQUAL)) {
            const token = this.previous();
            const value = this.parseAssignment();
            if (expr.kind === "Identifier" ||
                expr.kind === "MemberAccess" ||
                expr.kind === "Index") {
                return { kind: "Assign", target: expr, value, token };
            }
            throw new ParseError(`Invalid assignment target.`, token);
        }
        const compound = this.matchCompoundAssignOp();
        if (compound) {
            const value = this.parseAssignment();
            if (this.isAssignTarget(expr)) {
                return {
                    kind: "CompoundAssign",
                    target: expr,
                    operator: compound.operator,
                    value,
                    token: compound.assignToken,
                };
            }
            throw new ParseError("Invalid assignment target.", compound.assignToken);
        }
        return expr;
    }
    tryParseLambda() {
        if ((this.check(TokenType.IDENT) || this.check(TokenType.UNDERLINE)) &&
            this.peekNext().type === TokenType.FAT_ARROW) {
            const name = this.advance();
            const arrow = this.advance();
            const body = this.match(TokenType.LEFT_BRACE)
                ? this.parseBlock()
                : this.parseAssignment();
            return { kind: "Lambda", params: [{ name }], body, token: arrow };
        }
        if (!this.check(TokenType.LEFT_PAREN))
            return undefined;
        const saved = this.current;
        let params = [];
        let returnType;
        let throwsType;
        let arrow;
        let invalidInoutWildcard;
        try {
            this.advance();
            if (!this.check(TokenType.RIGHT_PAREN)) {
                do {
                    const isInout = this.match(TokenType.INOUT);
                    if (!this.check(TokenType.IDENT) && !this.check(TokenType.UNDERLINE)) {
                        this.current = saved;
                        return undefined;
                    }
                    const name = this.advance();
                    if (isInout && name.type === TokenType.UNDERLINE && !invalidInoutWildcard) {
                        invalidInoutWildcard = name;
                    }
                    let typeAnnotation;
                    if (this.match(TokenType.COLON)) {
                        typeAnnotation = this.parseType();
                    }
                    params.push({ name, typeAnnotation, ...(isInout ? { isInout: true } : {}) });
                } while (this.match(TokenType.COMMA));
            }
            if (!this.match(TokenType.RIGHT_PAREN)) {
                this.current = saved;
                return undefined;
            }
            if (this.match(TokenType.COLON)) {
                returnType = this.parseType();
            }
            if (this.match(TokenType.THROWS)) {
                throwsType = this.parseType();
            }
            if (!this.match(TokenType.FAT_ARROW)) {
                this.current = saved;
                return undefined;
            }
            arrow = this.previous();
        }
        catch (err) {
            if (err instanceof ParseError) {
                this.current = saved;
                return undefined;
            }
            throw err;
        }
        if (invalidInoutWildcard) {
            throw new ParseError("Wildcard '_' parameter cannot be 'inout'.", invalidInoutWildcard);
        }
        const body = this.match(TokenType.LEFT_BRACE)
            ? this.parseBlock()
            : this.parseAssignment();
        return { kind: "Lambda", params, returnType, throwsType, body, token: arrow };
    }
    parseTernary() {
        let expr = this.parsePrecedence(Precedence.LOGIC_OR);
        if (this.match(TokenType.QUESTION)) {
            const token = this.previous();
            const success = this.parseExpression();
            this.consume(TokenType.COLON, "Expected ':' after expression.");
            expr = { kind: "If", condition: expr, success, fail: this.parseAssignment(), token };
        }
        return expr;
    }
    peekBinaryOp(left) {
        const first = this.peek();
        const second = this.peekNext();
        // Handle <, <=, <<
        if (first.type === TokenType.LESS) {
            if (second.type === TokenType.EQUAL && this.isAdjacent(first, second)) {
                return {
                    token: { ...first, type: TokenType.LESS_EQUAL, lexeme: "<=" },
                    tokenCount: 2,
                    prec: Precedence.ORDER,
                };
            }
            if (second.type === TokenType.LESS && this.isAdjacent(first, second)) {
                return {
                    token: { ...first, type: TokenType.LESS_LESS, lexeme: "<<" },
                    tokenCount: 2,
                    prec: Precedence.SHIFT,
                };
            }
            return { token: first, tokenCount: 1, prec: Precedence.ORDER };
        }
        // Handle >, >=, >>
        if (first.type === TokenType.GREATER) {
            if (second.type === TokenType.EQUAL && this.isAdjacent(first, second)) {
                return {
                    token: { ...first, type: TokenType.GREATER_EQUAL, lexeme: ">=" },
                    tokenCount: 2,
                    prec: Precedence.ORDER,
                };
            }
            if (second.type === TokenType.GREATER && this.isAdjacent(first, second)) {
                return {
                    token: { ...first, type: TokenType.GREATER_GREATER, lexeme: ">>" },
                    tokenCount: 2,
                    prec: Precedence.SHIFT,
                };
            }
            return { token: first, tokenCount: 1, prec: Precedence.ORDER };
        }
        // Implicit multiplication: 3b, 4i2, 2π, 2(x + 1)
        if ((left.kind === "IntLit" || left.kind === "FloatLit" || left.kind === "ComplexLit") &&
            (first.type === TokenType.IDENT || first.type === TokenType.LEFT_PAREN) &&
            this.isAdjacent(left.token, first)) {
            return {
                token: { ...first, type: TokenType.STAR, lexeme: "*" },
                tokenCount: 0,
                prec: Precedence.IMPLICIT_MUL,
            };
        }
        switch (first.type) {
            case TokenType.PIPE_PIPE:
                return { token: first, tokenCount: 1, prec: Precedence.LOGIC_OR };
            case TokenType.AMP_AMP:
                return { token: first, tokenCount: 1, prec: Precedence.LOGIC_AND };
            case TokenType.EQUAL_EQUAL:
            case TokenType.BANG_EQUAL:
            case TokenType.TILDE_EQUAL:
                return { token: first, tokenCount: 1, prec: Precedence.EQUALITY };
            case TokenType.IN:
                return { token: first, tokenCount: 1, prec: Precedence.ORDER };
            case TokenType.PIPE:
                return { token: first, tokenCount: 1, prec: Precedence.BITWISE_OR };
            case TokenType.CARET:
                return { token: first, tokenCount: 1, prec: Precedence.BITWISE_XOR };
            case TokenType.AMP:
                return { token: first, tokenCount: 1, prec: Precedence.BITWISE_AND };
            case TokenType.PLUS:
            case TokenType.MINUS:
            case TokenType.UNION:
            case TokenType.BACKSLASH:
                return { token: first, tokenCount: 1, prec: Precedence.ADDITIVE };
            case TokenType.STAR:
            case TokenType.SLASH:
            case TokenType.DIV:
            case TokenType.PERCENT:
            case TokenType.CROSS:
            case TokenType.INTER:
                return { token: first, tokenCount: 1, prec: Precedence.MULTIPLICATIVE };
            case TokenType.STAR_STAR:
                return { token: first, tokenCount: 1, prec: Precedence.POWER, rightAssoc: true };
            default:
                return undefined;
        }
    }
    parsePrecedence(minPrec) {
        let left = this.parsePrefix();
        while (true) {
            const op = this.peekBinaryOp(left);
            if (!op || op.prec < minPrec)
                break;
            if (op.tokenCount >= 1)
                this.advance();
            if (op.tokenCount === 2)
                this.advance();
            const nextMinPrec = op.rightAssoc ? Precedence.UNARY : op.prec + 1;
            const right = this.parsePrecedence(nextMinPrec);
            if (op.token.type === TokenType.TILDE_EQUAL && this.match(TokenType.WITHIN)) {
                const withinToken = this.previous();
                const tolerance = this.parsePrecedence(Precedence.ORDER);
                left = { kind: "ApproxEqual", left, operator: op.token, right, withinToken, tolerance };
            }
            else {
                left = { kind: "Binary", left, operator: op.token, right };
            }
        }
        return left;
    }
    parsePrefix() {
        if (this.match(TokenType.PLUS, TokenType.MINUS, TokenType.BANG, TokenType.NOT, TokenType.TILDE)) {
            const operator = this.previous();
            return { kind: "Unary", operator, operand: this.parsePrecedence(Precedence.UNARY) };
        }
        if (this.match(TokenType.PLUS_PLUS, TokenType.MINUS_MINUS)) {
            const operator = this.previous();
            const target = this.parsePostfix();
            if (!this.isAssignTarget(target)) {
                throw new ParseError(`Invalid target for prefix '${operator.lexeme}'.`, operator);
            }
            return { kind: "Update", operator, target, prefix: true };
        }
        return this.parsePostfix();
    }
    parsePostfix() {
        let expr = this.parsePrimary();
        while (true) {
            if (this.match(TokenType.BANG)) {
                expr = { kind: "PostfixUnary", operator: this.previous(), operand: expr };
            }
            else if (this.match(TokenType.DOT)) {
                if (this.match(TokenType.INT_LIT)) {
                    expr = { kind: "MemberAccess", object: expr, name: this.previous() };
                }
                else if (this.check(TokenType.FLOAT_LIT) && /^\d+\.\d+$/.test(this.peek().lexeme)) {
                    const tok = this.advance();
                    const [first, second] = tok.lexeme.split(".");
                    const tokA = { type: TokenType.INT_LIT, lexeme: first, line: tok.line, column: tok.column };
                    const tokB = {
                        type: TokenType.INT_LIT,
                        lexeme: second,
                        line: tok.line,
                        column: tok.column + first.length + 1,
                    };
                    expr = { kind: "MemberAccess", object: expr, name: tokA };
                    expr = { kind: "MemberAccess", object: expr, name: tokB };
                }
                else {
                    const name = this.consume(TokenType.IDENT, "Expected property or method name after '.'.");
                    expr = { kind: "MemberAccess", object: expr, name };
                }
            }
            else if ((this.check(TokenType.PLUS_PLUS) || this.check(TokenType.MINUS_MINUS)) &&
                this.peek().line === this.previous().line) {
                const operator = this.advance();
                if (!this.isAssignTarget(expr)) {
                    throw new ParseError(`Invalid target for postfix '${operator.lexeme}'.`, operator);
                }
                expr = { kind: "Update", operator, target: expr, prefix: false };
            }
            else if (expr.kind !== "IntLit" &&
                expr.kind !== "FloatLit" &&
                expr.kind !== "ComplexLit" &&
                this.match(TokenType.LEFT_PAREN)) {
                const token = this.previous();
                let params = [];
                if (!this.check(TokenType.RIGHT_PAREN)) {
                    params = this.withLambdaAllowed(true, () => this.withBraceInitAllowed(true, () => this.parseExprWhile(() => {
                        if (this.match(TokenType.INOUT)) {
                            const kw = this.previous();
                            const target = this.parseExpression();
                            if (!this.isAssignTarget(target)) {
                                throw new ParseError("'inout' argument must be a mutable variable, field, or index.", kw);
                            }
                            return { kind: "InoutArg", target, token: kw };
                        }
                        return this.parseExpression();
                    }, TokenType.COMMA)));
                }
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after arguments.");
                expr = { kind: "FunctionCall", object: expr, args: params, token };
            }
            else if (this.match(TokenType.LEFT_BRACKET)) {
                const token = this.previous();
                if (this.match(TokenType.COLON)) {
                    const end = this.check(TokenType.RIGHT_BRACKET)
                        ? undefined
                        : this.parseExpression();
                    this.consume(TokenType.RIGHT_BRACKET, "Expected ']' after slice.");
                    expr = { kind: "Slicing", object: expr, end, token };
                }
                else {
                    const first = this.parseExpression();
                    if (this.match(TokenType.COLON)) {
                        const end = this.check(TokenType.RIGHT_BRACKET)
                            ? undefined
                            : this.parseExpression();
                        this.consume(TokenType.RIGHT_BRACKET, "Expected ']' after slice.");
                        expr = { kind: "Slicing", object: expr, start: first, end, token };
                    }
                    else {
                        const indexes = this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseExprWhile(() => this.parseExpression(), TokenType.COMMA, first)));
                        this.consume(TokenType.RIGHT_BRACKET, "Expected ']' after index.");
                        expr = { kind: "Index", object: expr, indexes, token };
                    }
                }
            }
            else if (this.match(TokenType.WITH)) {
                const token = this.previous();
                this.consume(TokenType.LEFT_BRACE, "Expected '{' after 'with'.");
                const updates = [];
                while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
                    const name = this.consume(TokenType.IDENT, "Expected field name in 'with' update.");
                    this.consume(TokenType.COLON, "Expected ':' after field name in 'with' update.");
                    const value = this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseExpression()));
                    updates.push({ name, value });
                    if (!this.match(TokenType.COMMA))
                        break;
                }
                this.consume(TokenType.RIGHT_BRACE, "Expected '}' after 'with' updates.");
                if (updates.length === 0) {
                    throw new ParseError("'with' expression must update at least one field.", token);
                }
                expr = { kind: "WithExpr", target: expr, updates, token };
            }
            else if (this.allowBraceInit &&
                expr.kind === "MemberAccess" &&
                expr.object.kind === "Identifier" &&
                this.match(TokenType.LEFT_BRACE)) {
                const token = this.previous();
                const fields = [];
                while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
                    const name = this.consume(TokenType.IDENT, "Expected field name in enum variant literal.");
                    this.consume(TokenType.COLON, "Expected ':' after field name in enum variant literal.");
                    const value = this.withLambdaAllowed(true, () => this.withBraceInitAllowed(true, () => this.parseExpression()));
                    fields.push({ name, value });
                    if (!this.match(TokenType.COMMA))
                        break;
                }
                this.consume(TokenType.RIGHT_BRACE, "Expected '}' after enum variant fields.");
                expr = { kind: "EnumInit", enumName: expr.object.token, variant: expr.name, fields, token };
            }
            else {
                break;
            }
        }
        return expr;
    }
    parseMapEntries() {
        const key = this.parseExpression();
        this.consume(TokenType.COLON, "Expected ':' after map key.");
        const value = this.parseExpression();
        return { key, value };
    }
    parseVecRows() {
        return this.parseExprWhile(() => this.parsePrecedence(Precedence.ADDITIVE), TokenType.COMMA);
    }
    parseIfExpr() {
        const token = this.previous();
        const condition = this.withBraceInitAllowed(false, () => this.withLambdaAllowed(false, () => this.parseExpression()));
        let success;
        if (this.match(TokenType.LEFT_BRACE)) {
            success = this.parseBlock();
        }
        else {
            this.consume(TokenType.FAT_ARROW, "Expected '{' or '=>' after if condition.");
            success = this.parseExpression();
        }
        let fail;
        if (this.match(TokenType.ELSE)) {
            if (this.match(TokenType.IF)) {
                fail = this.parseIfExpr();
            }
            else if (this.match(TokenType.LEFT_BRACE)) {
                fail = this.parseBlock();
            }
            else {
                this.consume(TokenType.FAT_ARROW, "Expected '{', 'if', or '=>' after 'else'.");
                fail = this.parseExpression();
            }
        }
        return { kind: "If", condition, success, fail, token };
    }
    parsePattern() {
        const first = this.parseSinglePattern();
        if (!this.check(TokenType.PIPE))
            return first;
        const token = this.peek();
        const patterns = [first];
        while (this.match(TokenType.PIPE)) {
            patterns.push(this.parseSinglePattern());
        }
        return { kind: "OrPat", patterns, token };
    }
    parseFieldPattern() {
        const field = this.consume(TokenType.IDENT, "Expected field name in pattern.");
        if (this.check(TokenType.IDENT) && this.peek().lexeme === "as") {
            this.advance();
            if (this.match(TokenType.UNDERLINE)) {
                const under = this.previous();
                if (this.match(TokenType.COLON)) {
                    const typeAnnotation = this.parseType();
                    return { field, pattern: { kind: "TypedPat", typeAnnotation, token: under } };
                }
                return { field, pattern: { kind: "WildcardPat", token: under } };
            }
            const alias = this.consume(TokenType.IDENT, "Expected binding name or '_' after 'as'.");
            if (this.match(TokenType.COLON)) {
                const typeAnnotation = this.parseType();
                return { field, pattern: { kind: "TypedPat", binding: alias, typeAnnotation, token: alias } };
            }
            return { field, pattern: { kind: "BindingPat", name: alias, token: alias } };
        }
        if (this.match(TokenType.COLON)) {
            return { field, pattern: this.parsePattern() };
        }
        return { field, pattern: { kind: "BindingPat", name: field, token: field } };
    }
    parseBraceFieldPatterns() {
        const fields = [];
        while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
            fields.push(this.parseFieldPattern());
            if (!this.match(TokenType.COMMA))
                break;
        }
        this.consume(TokenType.RIGHT_BRACE, "Expected '}' after field patterns.");
        return fields;
    }
    parseSinglePattern() {
        if (this.match(TokenType.LEFT_PAREN)) {
            const lparen = this.previous();
            const first = this.parsePattern();
            if (this.match(TokenType.COMMA)) {
                const elements = [first];
                while (!this.check(TokenType.RIGHT_PAREN) && !this.isAtEnd()) {
                    elements.push(this.parsePattern());
                    if (!this.match(TokenType.COMMA))
                        break;
                }
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after tuple pattern.");
                if (elements.length < 2) {
                    throw new ParseError("Tuple patterns must have at least 2 elements.", lparen);
                }
                return { kind: "TuplePat", elements, token: lparen };
            }
            this.consume(TokenType.RIGHT_PAREN, "Expected ')' after pattern.");
            return first;
        }
        if (this.match(TokenType.UNDERLINE)) {
            const token = this.previous();
            if (this.match(TokenType.COLON)) {
                const typeAnnotation = this.parseType();
                return { kind: "TypedPat", typeAnnotation, token };
            }
            return { kind: "WildcardPat", token };
        }
        if (this.match(TokenType.MINUS, TokenType.PLUS)) {
            const operator = this.previous();
            if (!this.check(TokenType.INT_LIT) && !this.check(TokenType.FLOAT_LIT) && !this.check(TokenType.COMPLEX_LIT)) {
                throw new ParseError("Expected numeric literal after sign in pattern.", this.peek());
            }
            const operand = this.parsePrimary();
            return { kind: "LiteralPat", expr: { kind: "Unary", operator, operand }, token: operator };
        }
        if (this.check(TokenType.INT_LIT) ||
            this.check(TokenType.FLOAT_LIT) ||
            this.check(TokenType.COMPLEX_LIT) ||
            this.check(TokenType.STRING_LIT) ||
            this.check(TokenType.TRUE) ||
            this.check(TokenType.FALSE) ||
            this.check(TokenType.NONE)) {
            const expr = this.parsePrimary();
            return { kind: "LiteralPat", expr, token: this.previous() };
        }
        if (this.match(TokenType.IDENT)) {
            const token = this.previous();
            if (token.lexeme === "Some" && this.match(TokenType.LEFT_PAREN)) {
                const inner = this.parsePattern();
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after 'Some' pattern.");
                return { kind: "SomePat", inner, token };
            }
            if (this.match(TokenType.DOT)) {
                const variant = this.consume(TokenType.IDENT, "Expected enum variant name after '.'.");
                if (this.match(TokenType.LEFT_BRACE)) {
                    const fields = this.parseBraceFieldPatterns();
                    return { kind: "EnumPat", enumName: token, variant, fields, hasBraces: true, token };
                }
                return { kind: "EnumPat", enumName: token, variant, fields: [], hasBraces: false, token };
            }
            if (this.match(TokenType.LEFT_BRACE)) {
                const fields = this.parseBraceFieldPatterns();
                return { kind: "StructPat", typeName: token, fields, token };
            }
            if (this.match(TokenType.COLON)) {
                const typeAnnotation = this.parseType();
                return { kind: "TypedPat", binding: token, typeAnnotation, token };
            }
            return { kind: "BindingPat", name: token, token };
        }
        const tok = this.peek();
        throw new ParseError(`Expected match pattern, got '${tok.lexeme}'.`, tok);
    }
    parseMatchArm() {
        const pattern = this.parsePattern();
        let guard;
        if (this.match(TokenType.IF)) {
            guard = this.withLambdaAllowed(false, () => this.withBraceInitAllowed(true, () => this.parseExpression()));
        }
        this.consume(TokenType.FAT_ARROW, "Expected '=>' after pattern.");
        const success = this.match(TokenType.LEFT_BRACE)
            ? this.parseBlock()
            : this.parseExpression();
        return { pattern, ...(guard ? { guard } : {}), success };
    }
    parseCatchArm() {
        let binding;
        let errorType;
        let token;
        if (this.match(TokenType.UNDERLINE)) {
            token = this.previous();
            if (this.match(TokenType.COLON)) {
                errorType = this.parseType();
            }
        }
        else {
            binding = this.consume(TokenType.IDENT, "Expected error binding name or '_' in catch arm.");
            token = binding;
            this.consume(TokenType.COLON, "Expected ':' and error type after catch binding.");
            errorType = this.parseType();
        }
        this.consume(TokenType.FAT_ARROW, "Expected '=>' after catch pattern.");
        const body = this.match(TokenType.LEFT_BRACE)
            ? this.parseBlock()
            : this.parseExpression();
        return { binding, errorType, body, token };
    }
    parseTryExpr() {
        const token = this.previous();
        this.consume(TokenType.LEFT_BRACE, "Expected '{' after 'try'.");
        const body = this.parseBlock();
        const catches = [];
        if (this.match(TokenType.CATCH)) {
            this.consume(TokenType.LEFT_BRACE, "Expected '{' after 'catch'.");
            while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
                catches.push(this.parseCatchArm());
                if (!this.match(TokenType.COMMA))
                    break;
            }
            this.consume(TokenType.RIGHT_BRACE, "Expected '}' after catch block.");
            if (catches.length === 0) {
                throw new ParseError("'catch' block must have at least one arm.", this.previous());
            }
        }
        let finallyBlock;
        if (this.match(TokenType.FINALLY)) {
            this.consume(TokenType.LEFT_BRACE, "Expected '{' after 'finally'.");
            finallyBlock = this.parseBlock();
        }
        if (catches.length === 0 && !finallyBlock) {
            throw new ParseError("Expected 'catch' or 'finally' after 'try' block.", this.peek());
        }
        return { kind: "Try", body, catches, finallyBlock, token };
    }
    decodeStringSegment(raw, token) {
        let out = "";
        for (let i = 0; i < raw.length; i++) {
            if (raw[i] !== "\\") {
                out += raw[i];
                continue;
            }
            i++;
            const esc = raw[i];
            switch (esc) {
                case "\"":
                    out += "\"";
                    break;
                case "\\":
                    out += "\\";
                    break;
                case "$":
                    out += "$";
                    break;
                case "n":
                    out += "\n";
                    break;
                case "r":
                    out += "\r";
                    break;
                case "t":
                    out += "\t";
                    break;
                case "0":
                    out += "\0";
                    break;
                case "\n": break;
                case "\r":
                    if (raw[i + 1] === "\n")
                        i++;
                    break;
                default:
                    throw new ParseError(`Invalid escape sequence '\\${esc}'.`, token);
            }
        }
        return out;
    }
    parseStringLiteral(token) {
        const raw = token.lexeme.slice(1, -1);
        const parts = [];
        let segStart = 0;
        let curLine = token.line;
        let curCol = token.column + 1;
        let hasInterp = false;
        const advancePos = (ch) => {
            if (ch === "\n") {
                curLine++;
                curCol = 1;
            }
            else {
                curCol++;
            }
        };
        let i = 0;
        while (i < raw.length) {
            if (raw[i] === "\\") {
                advancePos(raw[i]);
                i++;
                if (i < raw.length) {
                    advancePos(raw[i]);
                    i++;
                }
                continue;
            }
            if (raw[i] === "$" && raw[i + 1] === "{") {
                hasInterp = true;
                if (i > segStart) {
                    const text = this.decodeStringSegment(raw.slice(segStart, i), token);
                    if (text.length > 0)
                        parts.push({ kind: "StringLit", value: text, token });
                }
                const openLine = curLine;
                const openCol = curCol;
                advancePos("$");
                advancePos("{");
                i += 2;
                const exprStartIdx = i;
                const exprStartLine = curLine;
                const exprStartCol = curCol;
                const scanNestedStr = () => {
                    while (i < raw.length) {
                        if (raw[i] === "\\") {
                            advancePos(raw[i++]);
                            if (i < raw.length)
                                advancePos(raw[i++]);
                            continue;
                        }
                        if (raw[i] === "$" && raw[i + 1] === "{") {
                            advancePos(raw[i++]);
                            advancePos(raw[i++]);
                            scanBraces();
                            continue;
                        }
                        if (raw[i] === '"') {
                            advancePos(raw[i++]);
                            return;
                        }
                        advancePos(raw[i++]);
                    }
                };
                const scanBraces = () => {
                    let depth = 1;
                    while (i < raw.length && depth > 0) {
                        if (raw[i] === '"') {
                            advancePos(raw[i++]);
                            scanNestedStr();
                            continue;
                        }
                        if (raw[i] === "/" && raw[i + 1] === "/") {
                            while (i < raw.length && raw[i] !== "\n")
                                advancePos(raw[i++]);
                            continue;
                        }
                        if (raw[i] === "{")
                            depth++;
                        else if (raw[i] === "}")
                            depth--;
                        advancePos(raw[i++]);
                    }
                    return depth === 0;
                };
                if (!scanBraces()) {
                    throw new ParseError("Unterminated '${...}' interpolation in string literal.", {
                        ...token,
                        line: openLine,
                        column: openCol,
                        lexeme: "${",
                    });
                }
                const exprSrc = raw.slice(exprStartIdx, i - 1);
                if (exprSrc.trim().length === 0) {
                    throw new ParseError("Empty interpolation '${}' in string literal.", {
                        ...token,
                        line: openLine,
                        column: openCol,
                        lexeme: "${}",
                    });
                }
                let subTokens;
                try {
                    subTokens = tokenize(exprSrc);
                }
                catch (err) {
                    if (err instanceof LexerError) {
                        const shiftedLine = exprStartLine + err.line - 1;
                        const shiftedCol = err.line === 1 ? exprStartCol + err.column - 1 : err.column;
                        throw new ParseError(err.message, { ...token, line: shiftedLine, column: shiftedCol });
                    }
                    throw err;
                }
                const shifted = subTokens.map((t) => ({
                    ...t,
                    line: exprStartLine + t.line - 1,
                    column: t.line === 1 ? exprStartCol + t.column - 1 : t.column,
                }));
                parts.push(new Parser(shifted).parseExpression());
                segStart = i;
                continue;
            }
            advancePos(raw[i]);
            i++;
        }
        if (!hasInterp) {
            return { kind: "StringLit", value: this.decodeStringSegment(raw, token), token };
        }
        if (segStart < raw.length) {
            const tail = this.decodeStringSegment(raw.slice(segStart), token);
            if (tail.length > 0)
                parts.push({ kind: "StringLit", value: tail, token });
        }
        return { kind: "StringInterp", parts, token };
    }
    parsePrimary() {
        if (this.match(TokenType.INT_LIT)) {
            const token = this.previous();
            return { kind: "IntLit", value: BigInt(token.lexeme), token };
        }
        if (this.match(TokenType.FLOAT_LIT)) {
            const token = this.previous();
            return { kind: "FloatLit", value: Number(token.lexeme), token };
        }
        if (this.match(TokenType.COMPLEX_LIT)) {
            const token = this.previous();
            const imaginary = token.lexeme.slice(0, -1);
            return { kind: "ComplexLit", real: 0, imaginary: Number(imaginary), token };
        }
        if (this.match(TokenType.STRING_LIT)) {
            const token = this.previous();
            return this.parseStringLiteral(token);
        }
        if (this.match(TokenType.TRUE) || this.match(TokenType.FALSE)) {
            const token = this.previous();
            return { kind: "BooleanLit", value: token.type === TokenType.TRUE, token };
        }
        if (this.match(TokenType.NONE)) {
            const token = this.previous();
            return { kind: "NoneLit", token };
        }
        if (this.match(TokenType.TYPE_LIST, TokenType.TYPE_SET, TokenType.TYPE_MAP, TokenType.TYPE_DEQUE, TokenType.TYPE_HEAP)) {
            const token = this.previous();
            if (!this.check(TokenType.LEFT_PAREN)) {
                throw new ParseError(`Expected '(' after collection constructor '${token.lexeme}'.`, token);
            }
            return { kind: "Identifier", name: token.lexeme, token };
        }
        if (this.match(TokenType.IDENT)) {
            const token = this.previous();
            return { kind: "Identifier", name: token.lexeme, token };
        }
        if (this.match(TokenType.UNDERLINE)) {
            const token = this.previous();
            return { kind: "Wildcard", token };
        }
        if (this.match(TokenType.THIS)) {
            const token = this.previous();
            return { kind: "ThisExpr", token };
        }
        if (this.match(TokenType.LEFT_PAREN)) {
            const lparen = this.previous();
            const first = this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseExpression()));
            if (this.match(TokenType.COMMA)) {
                const elements = [first];
                while (!this.check(TokenType.RIGHT_PAREN) && !this.isAtEnd()) {
                    elements.push(this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseExpression())));
                    if (!this.match(TokenType.COMMA))
                        break;
                }
                this.consume(TokenType.RIGHT_PAREN, "Expected ')' after tuple elements.");
                if (elements.length < 2) {
                    throw new ParseError("Tuples must have at least 2 elements.", lparen);
                }
                return { kind: "TupleLit", elements, token: lparen };
            }
            this.consume(TokenType.RIGHT_PAREN, "Expected ')' after expression.");
            return { kind: "Grouping", expr: first };
        }
        if (this.match(TokenType.IF)) {
            return this.parseIfExpr();
        }
        if (this.match(TokenType.WHILE)) {
            const token = this.previous();
            const condition = this.withBraceInitAllowed(false, () => this.withLambdaAllowed(false, () => this.parseExpression()));
            let block;
            if (this.match(TokenType.LEFT_BRACE)) {
                block = this.parseBlock();
            }
            else {
                this.consume(TokenType.FAT_ARROW, "Expected '{' or '=>' after while loop condition.");
                block = this.parseExpression();
            }
            ;
            return { kind: "While", condition, block, token };
        }
        if (this.match(TokenType.FOR)) {
            const token = this.previous();
            let identifier;
            let destruct;
            if (this.check(TokenType.LEFT_PAREN)) {
                identifier = this.peek();
                destruct = this.parseDestructTarget();
            }
            else if (this.match(TokenType.IDENT, TokenType.UNDERLINE)) {
                identifier = this.previous();
            }
            else {
                const tok = this.peek();
                throw new ParseError(`Expected identifier, '_', or tuple pattern after 'for'.`, tok);
            }
            this.consume(TokenType.IN, "Expected 'in' after identifier in for expression.");
            const expr = this.withBraceInitAllowed(false, () => this.withLambdaAllowed(false, () => this.parseExpression()));
            let block;
            if (this.match(TokenType.LEFT_BRACE)) {
                block = this.parseBlock();
            }
            else {
                this.consume(TokenType.FAT_ARROW, "Expected '{' or '=>' after for loop condition.");
                block = this.parseExpression();
            }
            return { kind: "For", identifier, ...(destruct ? { destruct } : {}), expr, block, token };
        }
        if (this.match(TokenType.MATCH)) {
            const token = this.previous();
            const expr = this.withBraceInitAllowed(false, () => this.parseExpression());
            this.consume(TokenType.LEFT_BRACE, "Expected '{' for match.");
            const arms = [];
            while (!this.check(TokenType.RIGHT_BRACE) && !this.isAtEnd()) {
                arms.push(this.parseMatchArm());
                if (!this.match(TokenType.COMMA))
                    break;
            }
            this.consume(TokenType.RIGHT_BRACE, "Expected '}' after match body.");
            return { kind: "Match", expr, arms, token };
        }
        if (this.match(TokenType.TRY)) {
            return this.parseTryExpr();
        }
        if (this.match(TokenType.LEFT_BRACKET)) {
            const token = this.previous();
            let elements = [];
            if (!this.match(TokenType.RIGHT_BRACKET)) {
                const first = this.withLambdaAllowed(true, () => this.parseExpression());
                if (this.match(TokenType.TO, TokenType.UNTIL)) {
                    const inclusive = this.previous().type === TokenType.TO;
                    const last = this.parseExpression();
                    const step = this.match(TokenType.BY) ? this.parseExpression() : undefined;
                    this.consume(TokenType.RIGHT_BRACKET, "Expected ']' after list.");
                    return { kind: "ListDynamicLit", start: first, end: last, inclusive, step, token };
                }
                else {
                    elements = this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseExprWhile(() => this.parseExpression(), TokenType.COMMA, first)));
                }
                this.consume(TokenType.RIGHT_BRACKET, "Expected ']' after list.");
            }
            return { kind: "ListLit", elements, token };
        }
        if (this.match(TokenType.LESS)) {
            const token = this.previous();
            if (this.match(TokenType.GREATER)) {
                return { kind: "VectorLit", elements: [], token };
            }
            const rows = this.parseExprWhile(() => this.parseVecRows(), TokenType.SEMICOLON);
            this.consume(TokenType.GREATER, "Expected '>' after vector or matrix literal.");
            if (rows.length === 1) {
                return { kind: "VectorLit", elements: rows[0], token };
            }
            const nbRows = rows.length;
            const nbCols = rows[0].length;
            for (let r = 1; r < nbRows; r++) {
                if (rows[r].length !== nbCols) {
                    throw new ParseError(`Matrix row ${r + 1} has ${rows[r].length} columns, expected ${nbCols}.`, token);
                }
            }
            return {
                kind: "MatrixLit",
                cells: rows.flat(),
                nbRows,
                nbCols,
                token,
            };
        }
        if (this.match(TokenType.LEFT_BRACE)) {
            const token = this.previous();
            if (this.match(TokenType.RIGHT_BRACE)) {
                return { kind: "Block", statements: [], token };
            }
            if (this.isStatementStart()) {
                return this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseBlockBody(token)));
            }
            const first = this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseExpression()));
            if (this.match(TokenType.COLON)) {
                const firstValue = this.withLambdaAllowed(true, () => this.parseExpression());
                const entries = [{ key: first, value: firstValue }];
                while (this.match(TokenType.COMMA)) {
                    if (this.check(TokenType.RIGHT_BRACE))
                        break;
                    entries.push(this.withLambdaAllowed(true, () => this.parseMapEntries()));
                }
                this.consume(TokenType.RIGHT_BRACE, "Expected '}' after map.");
                return { kind: "MapLit", entries, token };
            }
            else if (this.check(TokenType.COMMA) || this.check(TokenType.RIGHT_BRACE)) {
                const elements = [first];
                while (this.match(TokenType.COMMA)) {
                    if (this.check(TokenType.RIGHT_BRACE))
                        break;
                    elements.push(this.withLambdaAllowed(true, () => this.parseExpression()));
                }
                this.consume(TokenType.RIGHT_BRACE, "Expected '}' after set.");
                return { kind: "SetLit", elements, token };
            }
            else {
                const hasSemicolon = this.match(TokenType.SEMICOLON);
                const firstStmt = { kind: "ExprStmt", expr: first, hasSemicolon };
                return this.withBraceInitAllowed(true, () => this.withLambdaAllowed(true, () => this.parseBlockBody(token, firstStmt)));
            }
        }
        const tok = this.peek();
        throw new ParseError(`Unexpected token '${tok.lexeme}' at ${tok.line}:${tok.column}`, tok);
    }
}
