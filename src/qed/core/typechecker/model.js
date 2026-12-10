import { TokenType } from "../token.js";
import { mangleFuncName, Types } from "../types.js";
export const SYNTH_TOKEN = {
    type: TokenType.IDENT,
    lexeme: "Error",
    line: 1,
    column: 1,
};
function makeBuiltinErrors() {
    const errorTrait = {
        name: "Error",
        parents: [],
        allParents: new Set(),
        doc: "Base trait for all throwable error values in QED.",
        methods: new Map([
            [
                "message",
                [
                    {
                        params: [],
                        returnType: Types.String,
                        hasParens: false,
                        mangledName: "message",
                        visibility: "public",
                        isStatic: false,
                        isMutating: false,
                        declaringStruct: "Error",
                        token: SYNTH_TOKEN,
                        doc: "Human-readable description of the error.",
                    },
                ],
            ],
        ]),
    };
    const makeErrStruct = (name, doc) => ({
        name,
        traits: new Set(["Error"]),
        directTraits: ["Error"],
        doc,
        fields: new Map([
            [
                "message",
                {
                    type: Types.String,
                    isConst: true,
                    isStatic: false,
                    hasDefault: true,
                    getVisibility: "public",
                    setVisibility: "public",
                    declaringStruct: name,
                    token: SYNTH_TOKEN,
                    declOrder: 0,
                    doc: "Human-readable description of the error.",
                },
            ],
        ]),
        staticFields: new Map(),
        methods: new Map([
            [
                "init",
                [
                    {
                        params: [Types.String],
                        returnType: Types.Void,
                        hasParens: true,
                        mangledName: mangleFuncName("init", [Types.String]),
                        visibility: "public",
                        isStatic: false,
                        isMutating: false,
                        declaringStruct: name,
                        token: SYNTH_TOKEN,
                        doc: "Creates an error with a descriptive message.",
                    },
                    {
                        params: [],
                        returnType: Types.Void,
                        hasParens: true,
                        mangledName: mangleFuncName("init", []),
                        visibility: "public",
                        isStatic: false,
                        isMutating: false,
                        declaringStruct: name,
                        token: SYNTH_TOKEN,
                        doc: "Creates an error with an empty message.",
                    },
                ],
            ],
        ]),
        staticMethods: new Map(),
    });
    return {
        traits: new Map([["Error", errorTrait]]),
        structs: new Map([
            ["MathError", makeErrStruct("MathError", "Arithmetic or linear algebra failure.")],
            ["BoundsError", makeErrStruct("BoundsError", "Index out of bounds or missing Map key.")],
            ["ValueError", makeErrStruct("ValueError", "Invalid value or empty Optional unwrap.")],
        ]),
    };
}
export const BUILTIN_ERRORS = makeBuiltinErrors();
