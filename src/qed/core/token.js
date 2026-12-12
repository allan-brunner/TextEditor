export var TokenType;
(function (TokenType) {
    // Single-character delimiters & punctuation
    TokenType["LEFT_PAREN"] = "LEFT_PAREN";
    TokenType["RIGHT_PAREN"] = "RIGHT_PAREN";
    TokenType["LEFT_BRACE"] = "LEFT_BRACE";
    TokenType["RIGHT_BRACE"] = "RIGHT_BRACE";
    TokenType["LEFT_BRACKET"] = "LEFT_BRACKET";
    TokenType["RIGHT_BRACKET"] = "RIGHT_BRACKET";
    TokenType["COMMA"] = "COMMA";
    TokenType["DOT"] = "DOT";
    TokenType["SEMICOLON"] = "SEMICOLON";
    TokenType["COLON"] = "COLON";
    TokenType["QUESTION"] = "QUESTION";
    TokenType["UNDERLINE"] = "UNDERLINE";
    // Multi-character delimiters & arrows
    TokenType["THIN_ARROW"] = "THIN_ARROW";
    TokenType["FAT_ARROW"] = "FAT_ARROW";
    // Mathematical & symbolic operators
    TokenType["PLUS"] = "PLUS";
    TokenType["MINUS"] = "MINUS";
    TokenType["STAR"] = "STAR";
    TokenType["STAR_STAR"] = "STAR_STAR";
    TokenType["SLASH"] = "SLASH";
    TokenType["PERCENT"] = "PERCENT";
    TokenType["BANG"] = "BANG";
    TokenType["NOT"] = "NOT";
    TokenType["BACKSLASH"] = "BACKSLASH";
    TokenType["SQRT"] = "SQRT";
    TokenType["NOT_IN"] = "NOT_IN";
    TokenType["EMPTY_SET"] = "EMPTY_SET";
    // Bitwise operators
    TokenType["AMP"] = "AMP";
    TokenType["PIPE"] = "PIPE";
    TokenType["CARET"] = "CARET";
    TokenType["TILDE"] = "TILDE";
    TokenType["LESS_LESS"] = "LESS_LESS";
    TokenType["GREATER_GREATER"] = "GREATER_GREATER";
    // Comparison & logical operators
    TokenType["EQUAL"] = "EQUAL";
    TokenType["EQUAL_EQUAL"] = "EQUAL_EQUAL";
    TokenType["BANG_EQUAL"] = "BANG_EQUAL";
    TokenType["TILDE_EQUAL"] = "TILDE_EQUAL";
    TokenType["LESS"] = "LESS";
    TokenType["LESS_EQUAL"] = "LESS_EQUAL";
    TokenType["GREATER"] = "GREATER";
    TokenType["GREATER_EQUAL"] = "GREATER_EQUAL";
    TokenType["AMP_AMP"] = "AMP_AMP";
    TokenType["PIPE_PIPE"] = "PIPE_PIPE";
    // Compound assignation operators
    TokenType["PLUS_EQUAL"] = "PLUS_EQUAL";
    TokenType["MINUS_EQUAL"] = "MINUS_EQUAL";
    TokenType["STAR_EQUAL"] = "STAR_EQUAL";
    TokenType["STAR_STAR_EQUAL"] = "STAR_STAR_EQUAL";
    TokenType["SLASH_EQUAL"] = "SLASH_EQUAL";
    TokenType["PERCENT_EQUAL"] = "PERCENT_EQUAL";
    TokenType["AMP_EQUAL"] = "AMP_EQUAL";
    TokenType["PIPE_EQUAL"] = "PIPE_EQUAL";
    TokenType["CARET_EQUAL"] = "CARET_EQUAL";
    // Update operators
    TokenType["PLUS_PLUS"] = "PLUS_PLUS";
    TokenType["MINUS_MINUS"] = "MINUS_MINUS";
    // Word operators
    TokenType["DIV"] = "DIV";
    TokenType["CROSS"] = "CROSS";
    TokenType["INTER"] = "INTER";
    TokenType["UNION"] = "UNION";
    TokenType["IN"] = "IN";
    TokenType["WITHIN"] = "WITHIN";
    // Declaration & control-flow keywords
    TokenType["IMPORT"] = "IMPORT";
    TokenType["PUBLIC"] = "PUBLIC";
    TokenType["PRIVATE"] = "PRIVATE";
    TokenType["STRUCT"] = "STRUCT";
    TokenType["TRAIT"] = "TRAIT";
    TokenType["ENUM"] = "ENUM";
    TokenType["MUTATING"] = "MUTATING";
    TokenType["STATIC"] = "STATIC";
    TokenType["WITH"] = "WITH";
    TokenType["FUNC"] = "FUNC";
    TokenType["INOUT"] = "INOUT";
    TokenType["LET"] = "LET";
    TokenType["CONST"] = "CONST";
    TokenType["RETURN"] = "RETURN";
    TokenType["BREAK"] = "BREAK";
    TokenType["CONTINUE"] = "CONTINUE";
    TokenType["IF"] = "IF";
    TokenType["ELSE"] = "ELSE";
    TokenType["WHILE"] = "WHILE";
    TokenType["FOR"] = "FOR";
    TokenType["MATCH"] = "MATCH";
    TokenType["TRUE"] = "TRUE";
    TokenType["FALSE"] = "FALSE";
    TokenType["NONE"] = "NONE";
    TokenType["THIS"] = "THIS";
    TokenType["TO"] = "TO";
    TokenType["UNTIL"] = "UNTIL";
    TokenType["BY"] = "BY";
    TokenType["TRY"] = "TRY";
    TokenType["CATCH"] = "CATCH";
    TokenType["FINALLY"] = "FINALLY";
    TokenType["THROW"] = "THROW";
    TokenType["THROWS"] = "THROWS";
    // Built-in type keywords
    TokenType["TYPE_BOOLEAN"] = "TYPE_BOOLEAN";
    TokenType["TYPE_INT"] = "TYPE_INT";
    TokenType["TYPE_BIGINT"] = "TYPE_BIGINT";
    TokenType["TYPE_FLOAT"] = "TYPE_FLOAT";
    TokenType["TYPE_DOUBLE"] = "TYPE_DOUBLE";
    TokenType["TYPE_STRING"] = "TYPE_STRING";
    TokenType["TYPE_VECTOR"] = "TYPE_VECTOR";
    TokenType["TYPE_MATRIX"] = "TYPE_MATRIX";
    TokenType["TYPE_COMPLEX"] = "TYPE_COMPLEX";
    TokenType["TYPE_LIST"] = "TYPE_LIST";
    TokenType["TYPE_SET"] = "TYPE_SET";
    TokenType["TYPE_DEQUE"] = "TYPE_DEQUE";
    TokenType["TYPE_HEAP"] = "TYPE_HEAP";
    TokenType["TYPE_MAP"] = "TYPE_MAP";
    TokenType["TYPE_VOID"] = "TYPE_VOID";
    // Literals & identifiers
    TokenType["IDENT"] = "IDENT";
    TokenType["INT_LIT"] = "INT_LIT";
    TokenType["FLOAT_LIT"] = "FLOAT_LIT";
    TokenType["COMPLEX_LIT"] = "COMPLEX_LIT";
    TokenType["STRING_LIT"] = "STRING_LIT";
    TokenType["EOF"] = "EOF";
})(TokenType || (TokenType = {}));
export const KEYWORDS = new Map(Object.entries({
    // Word operators
    div: TokenType.DIV,
    cross: TokenType.CROSS,
    inter: TokenType.INTER,
    union: TokenType.UNION,
    in: TokenType.IN,
    within: TokenType.WITHIN,
    // Keywords
    import: TokenType.IMPORT,
    public: TokenType.PUBLIC,
    private: TokenType.PRIVATE,
    struct: TokenType.STRUCT,
    trait: TokenType.TRAIT,
    enum: TokenType.ENUM,
    mutating: TokenType.MUTATING,
    static: TokenType.STATIC,
    with: TokenType.WITH,
    func: TokenType.FUNC,
    inout: TokenType.INOUT,
    let: TokenType.LET,
    const: TokenType.CONST,
    return: TokenType.RETURN,
    break: TokenType.BREAK,
    continue: TokenType.CONTINUE,
    if: TokenType.IF,
    else: TokenType.ELSE,
    while: TokenType.WHILE,
    for: TokenType.FOR,
    match: TokenType.MATCH,
    try: TokenType.TRY,
    catch: TokenType.CATCH,
    finally: TokenType.FINALLY,
    throw: TokenType.THROW,
    throws: TokenType.THROWS,
    true: TokenType.TRUE,
    false: TokenType.FALSE,
    None: TokenType.NONE,
    this: TokenType.THIS,
    to: TokenType.TO,
    until: TokenType.UNTIL,
    by: TokenType.BY,
    _: TokenType.UNDERLINE,
    // Types
    Boolean: TokenType.TYPE_BOOLEAN,
    Int: TokenType.TYPE_INT,
    BigInt: TokenType.TYPE_BIGINT,
    Float: TokenType.TYPE_FLOAT,
    Double: TokenType.TYPE_DOUBLE,
    String: TokenType.TYPE_STRING,
    Vector: TokenType.TYPE_VECTOR,
    Matrix: TokenType.TYPE_MATRIX,
    Complex: TokenType.TYPE_COMPLEX,
    List: TokenType.TYPE_LIST,
    Set: TokenType.TYPE_SET,
    Deque: TokenType.TYPE_DEQUE,
    Heap: TokenType.TYPE_HEAP,
    Map: TokenType.TYPE_MAP,
    Void: TokenType.TYPE_VOID,
}));
