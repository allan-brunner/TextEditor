import { TokenType } from "../token.js";
export var Precedence;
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
export const COMPOUND_ASSIGN_SINGLE = {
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
export const SINGLE_OVERLOADABLE_OPS = new Set([
    TokenType.PLUS,
    TokenType.MINUS,
    TokenType.STAR,
    TokenType.SLASH,
    TokenType.DIV,
    TokenType.PERCENT,
    TokenType.STAR_STAR,
    TokenType.CROSS,
    TokenType.UNION,
    TokenType.INTER,
    TokenType.BACKSLASH,
    TokenType.AMP,
    TokenType.PIPE,
    TokenType.CARET,
    TokenType.TILDE,
    TokenType.BANG,
    TokenType.EQUAL_EQUAL,
    TokenType.BANG_EQUAL,
    TokenType.TILDE_EQUAL,
    TokenType.GREATER_EQUAL,
    TokenType.LESS_EQUAL,
]);
