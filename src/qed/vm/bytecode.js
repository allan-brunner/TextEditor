export const NO_LOC = { line: 1, column: 1 };
export var NumericTag;
(function (NumericTag) {
    NumericTag[NumericTag["Int"] = 0] = "Int";
    NumericTag[NumericTag["BigInt"] = 1] = "BigInt";
    NumericTag[NumericTag["Float"] = 2] = "Float";
    NumericTag[NumericTag["Double"] = 3] = "Double";
    NumericTag[NumericTag["Complex"] = 4] = "Complex";
})(NumericTag || (NumericTag = {}));
export var OpCode;
(function (OpCode) {
    // Constants and stack
    OpCode[OpCode["CONST"] = 0] = "CONST";
    OpCode[OpCode["NONE"] = 1] = "NONE";
    OpCode[OpCode["VOID"] = 2] = "VOID";
    OpCode[OpCode["TRUE"] = 3] = "TRUE";
    OpCode[OpCode["FALSE"] = 4] = "FALSE";
    OpCode[OpCode["POP"] = 5] = "POP";
    OpCode[OpCode["DUP"] = 6] = "DUP";
    OpCode[OpCode["DUP_N"] = 7] = "DUP_N";
    // Variabls and scopes
    OpCode[OpCode["GET_LOCAL"] = 8] = "GET_LOCAL";
    OpCode[OpCode["SET_LOCAL"] = 9] = "SET_LOCAL";
    OpCode[OpCode["GET_GLOBAL"] = 10] = "GET_GLOBAL";
    OpCode[OpCode["SET_GLOBAL"] = 11] = "SET_GLOBAL";
    OpCode[OpCode["DEFINE_GLOBAL"] = 12] = "DEFINE_GLOBAL";
    OpCode[OpCode["GET_UPVALUE"] = 13] = "GET_UPVALUE";
    OpCode[OpCode["SET_UPVALUE"] = 14] = "SET_UPVALUE";
    OpCode[OpCode["CLOSE_UPVALUE"] = 15] = "CLOSE_UPVALUE";
    // Arithmetic, linear algebra and bitwise
    OpCode[OpCode["ADD"] = 16] = "ADD";
    OpCode[OpCode["SUB"] = 17] = "SUB";
    OpCode[OpCode["MUL"] = 18] = "MUL";
    OpCode[OpCode["DIV"] = 19] = "DIV";
    OpCode[OpCode["INT_DIV"] = 20] = "INT_DIV";
    OpCode[OpCode["MOD"] = 21] = "MOD";
    OpCode[OpCode["POW"] = 22] = "POW";
    OpCode[OpCode["CROSS"] = 23] = "CROSS";
    OpCode[OpCode["FACTORIAL"] = 24] = "FACTORIAL";
    OpCode[OpCode["NEG"] = 25] = "NEG";
    OpCode[OpCode["POS"] = 26] = "POS";
    OpCode[OpCode["NOT"] = 27] = "NOT";
    OpCode[OpCode["BIT_NOT"] = 28] = "BIT_NOT";
    OpCode[OpCode["BIT_AND"] = 29] = "BIT_AND";
    OpCode[OpCode["BIT_OR"] = 30] = "BIT_OR";
    OpCode[OpCode["BIT_XOR"] = 31] = "BIT_XOR";
    OpCode[OpCode["SHL"] = 32] = "SHL";
    OpCode[OpCode["SHR"] = 33] = "SHR";
    // Comparisons and sets
    OpCode[OpCode["EQ"] = 34] = "EQ";
    OpCode[OpCode["NEQ"] = 35] = "NEQ";
    OpCode[OpCode["APPROX_EQ"] = 36] = "APPROX_EQ";
    OpCode[OpCode["APPROX_EQ_TOL"] = 37] = "APPROX_EQ_TOL";
    OpCode[OpCode["LT"] = 38] = "LT";
    OpCode[OpCode["LE"] = 39] = "LE";
    OpCode[OpCode["GT"] = 40] = "GT";
    OpCode[OpCode["GE"] = 41] = "GE";
    OpCode[OpCode["IN"] = 42] = "IN";
    OpCode[OpCode["UNION"] = 43] = "UNION";
    OpCode[OpCode["INTER"] = 44] = "INTER";
    OpCode[OpCode["SET_DIFF"] = 45] = "SET_DIFF";
    // Numeric coercion
    OpCode[OpCode["CAST_NUM"] = 46] = "CAST_NUM";
    // Control flow
    OpCode[OpCode["JUMP"] = 47] = "JUMP";
    OpCode[OpCode["JUMP_IF_FALSE"] = 48] = "JUMP_IF_FALSE";
    OpCode[OpCode["JUMP_IF_TRUE"] = 49] = "JUMP_IF_TRUE";
    OpCode[OpCode["LOOP"] = 50] = "LOOP";
    OpCode[OpCode["PUSH_HANDLER"] = 51] = "PUSH_HANDLER";
    OpCode[OpCode["POP_HANDLER"] = 52] = "POP_HANDLER";
    OpCode[OpCode["THROW"] = 53] = "THROW";
    OpCode[OpCode["IS_INSTANCE"] = 54] = "IS_INSTANCE";
    // Collections, vectors and matrices
    OpCode[OpCode["BUILD_LIST"] = 55] = "BUILD_LIST";
    OpCode[OpCode["BUILD_RANGE"] = 56] = "BUILD_RANGE";
    OpCode[OpCode["BUILD_SET"] = 57] = "BUILD_SET";
    OpCode[OpCode["BUILD_MAP"] = 58] = "BUILD_MAP";
    OpCode[OpCode["BUILD_VEC"] = 59] = "BUILD_VEC";
    OpCode[OpCode["BUILD_MAT"] = 60] = "BUILD_MAT";
    OpCode[OpCode["BUILD_TUPLE"] = 61] = "BUILD_TUPLE";
    OpCode[OpCode["INDEX_GET"] = 62] = "INDEX_GET";
    OpCode[OpCode["INDEX_SET"] = 63] = "INDEX_SET";
    OpCode[OpCode["SLICE"] = 64] = "SLICE";
    OpCode[OpCode["ITER_INIT"] = 65] = "ITER_INIT";
    OpCode[OpCode["ITER_RANGE"] = 66] = "ITER_RANGE";
    OpCode[OpCode["ITER_NEXT"] = 67] = "ITER_NEXT";
    // Functions and structs
    OpCode[OpCode["CLOSURE"] = 68] = "CLOSURE";
    OpCode[OpCode["CALL"] = 69] = "CALL";
    OpCode[OpCode["RETURN"] = 70] = "RETURN";
    OpCode[OpCode["CLONE"] = 71] = "CLONE";
    OpCode[OpCode["MAKE_INOUT"] = 72] = "MAKE_INOUT";
    OpCode[OpCode["STRUCT"] = 73] = "STRUCT";
    OpCode[OpCode["TRAIT"] = 74] = "TRAIT";
    OpCode[OpCode["ENUM"] = 75] = "ENUM";
    OpCode[OpCode["BUILD_ENUM"] = 76] = "BUILD_ENUM";
    OpCode[OpCode["IS_VARIANT"] = 77] = "IS_VARIANT";
    OpCode[OpCode["GET_VARIANT_FIELD"] = 78] = "GET_VARIANT_FIELD";
    OpCode[OpCode["ATTACH_TRAIT"] = 79] = "ATTACH_TRAIT";
    OpCode[OpCode["METHOD"] = 80] = "METHOD";
    OpCode[OpCode["STATIC_METHOD"] = 81] = "STATIC_METHOD";
    OpCode[OpCode["FIELD_INIT"] = 82] = "FIELD_INIT";
    OpCode[OpCode["GET_PROP"] = 83] = "GET_PROP";
    OpCode[OpCode["SET_PROP"] = 84] = "SET_PROP";
    OpCode[OpCode["CONSTRUCT"] = 85] = "CONSTRUCT";
    OpCode[OpCode["INVOKE"] = 86] = "INVOKE";
    OpCode[OpCode["IMPORT_BUILTIN"] = 87] = "IMPORT_BUILTIN";
})(OpCode || (OpCode = {}));
export const OPCODE_INFO = {
    [OpCode.CONST]: { name: "CONST", operands: "const16" },
    [OpCode.NONE]: { name: "NONE", operands: "none" },
    [OpCode.VOID]: { name: "VOID", operands: "none" },
    [OpCode.TRUE]: { name: "TRUE", operands: "none" },
    [OpCode.FALSE]: { name: "FALSE", operands: "none" },
    [OpCode.POP]: { name: "POP", operands: "none" },
    [OpCode.DUP]: { name: "DUP", operands: "none" },
    [OpCode.DUP_N]: { name: "DUP_N", operands: "u8" },
    [OpCode.GET_LOCAL]: { name: "GET_LOCAL", operands: "u16" },
    [OpCode.SET_LOCAL]: { name: "SET_LOCAL", operands: "u16" },
    [OpCode.GET_GLOBAL]: { name: "GET_GLOBAL", operands: "const16" },
    [OpCode.SET_GLOBAL]: { name: "SET_GLOBAL", operands: "const16" },
    [OpCode.DEFINE_GLOBAL]: { name: "DEFINE_GLOBAL", operands: "const16" },
    [OpCode.GET_UPVALUE]: { name: "GET_UPVALUE", operands: "u16" },
    [OpCode.SET_UPVALUE]: { name: "SET_UPVALUE", operands: "u16" },
    [OpCode.CLOSE_UPVALUE]: { name: "CLOSE_UPVALUE", operands: "u16" },
    [OpCode.ADD]: { name: "ADD", operands: "none" },
    [OpCode.SUB]: { name: "SUB", operands: "none" },
    [OpCode.MUL]: { name: "MUL", operands: "none" },
    [OpCode.DIV]: { name: "DIV", operands: "none" },
    [OpCode.INT_DIV]: { name: "INT_DIV", operands: "none" },
    [OpCode.MOD]: { name: "MOD", operands: "none" },
    [OpCode.POW]: { name: "POW", operands: "none" },
    [OpCode.CROSS]: { name: "CROSS", operands: "none" },
    [OpCode.FACTORIAL]: { name: "FACTORIAL", operands: "none" },
    [OpCode.NEG]: { name: "NEG", operands: "none" },
    [OpCode.POS]: { name: "POS", operands: "none" },
    [OpCode.NOT]: { name: "NOT", operands: "none" },
    [OpCode.BIT_NOT]: { name: "BIT_NOT", operands: "none" },
    [OpCode.BIT_AND]: { name: "BIT_AND", operands: "none" },
    [OpCode.BIT_OR]: { name: "BIT_OR", operands: "none" },
    [OpCode.BIT_XOR]: { name: "BIT_XOR", operands: "none" },
    [OpCode.SHL]: { name: "SHL", operands: "none" },
    [OpCode.SHR]: { name: "SHR", operands: "none" },
    [OpCode.EQ]: { name: "EQ", operands: "none" },
    [OpCode.NEQ]: { name: "NEQ", operands: "none" },
    [OpCode.APPROX_EQ]: { name: "APPROX_EQ", operands: "none" },
    [OpCode.APPROX_EQ_TOL]: { name: "APPROX_EQ_TOL", operands: "none" },
    [OpCode.LT]: { name: "LT", operands: "none" },
    [OpCode.LE]: { name: "LE", operands: "none" },
    [OpCode.GT]: { name: "GT", operands: "none" },
    [OpCode.GE]: { name: "GE", operands: "none" },
    [OpCode.IN]: { name: "IN", operands: "none" },
    [OpCode.UNION]: { name: "UNION", operands: "none" },
    [OpCode.INTER]: { name: "INTER", operands: "none" },
    [OpCode.SET_DIFF]: { name: "SET_DIFF", operands: "none" },
    [OpCode.CAST_NUM]: { name: "CAST_NUM", operands: "u8" },
    [OpCode.JUMP]: { name: "JUMP", operands: "jump16" },
    [OpCode.JUMP_IF_FALSE]: { name: "JUMP_IF_FALSE", operands: "jump16" },
    [OpCode.JUMP_IF_TRUE]: { name: "JUMP_IF_TRUE", operands: "jump16" },
    [OpCode.LOOP]: { name: "LOOP", operands: "loop16" },
    [OpCode.PUSH_HANDLER]: { name: "PUSH_HANDLER", operands: "jump16" },
    [OpCode.POP_HANDLER]: { name: "POP_HANDLER", operands: "none" },
    [OpCode.THROW]: { name: "THROW", operands: "none" },
    [OpCode.IS_INSTANCE]: { name: "IS_INSTANCE", operands: "none" },
    [OpCode.BUILD_LIST]: { name: "BUILD_LIST", operands: "u16" },
    [OpCode.BUILD_RANGE]: { name: "BUILD_RANGE", operands: "u8" },
    [OpCode.BUILD_SET]: { name: "BUILD_SET", operands: "u16" },
    [OpCode.BUILD_MAP]: { name: "BUILD_MAP", operands: "u16" },
    [OpCode.BUILD_VEC]: { name: "BUILD_VEC", operands: "u16" },
    [OpCode.BUILD_MAT]: { name: "BUILD_MAT", operands: "u16_u16" },
    [OpCode.BUILD_TUPLE]: { name: "BUILD_TUPLE", operands: "u16" },
    [OpCode.INDEX_GET]: { name: "INDEX_GET", operands: "u8" },
    [OpCode.INDEX_SET]: { name: "INDEX_SET", operands: "u8" },
    [OpCode.SLICE]: { name: "SLICE", operands: "u8" },
    [OpCode.ITER_INIT]: { name: "ITER_INIT", operands: "none" },
    [OpCode.ITER_RANGE]: { name: "ITER_RANGE", operands: "u8" },
    [OpCode.ITER_NEXT]: { name: "ITER_NEXT", operands: "jump16" },
    [OpCode.CLOSURE]: { name: "CLOSURE", operands: "const16" },
    [OpCode.CALL]: { name: "CALL", operands: "u8" },
    [OpCode.RETURN]: { name: "RETURN", operands: "none" },
    [OpCode.CLONE]: { name: "CLONE", operands: "none" },
    [OpCode.MAKE_INOUT]: { name: "MAKE_INOUT", operands: "none" },
    [OpCode.STRUCT]: { name: "STRUCT", operands: "const16" },
    [OpCode.TRAIT]: { name: "TRAIT", operands: "const16" },
    [OpCode.ATTACH_TRAIT]: { name: "ATTACH_TRAIT", operands: "const16" },
    [OpCode.METHOD]: { name: "METHOD", operands: "const16" },
    [OpCode.STATIC_METHOD]: { name: "STATIC_METHOD", operands: "const16" },
    [OpCode.FIELD_INIT]: { name: "FIELD_INIT", operands: "const16" },
    [OpCode.GET_PROP]: { name: "GET_PROP", operands: "const16" },
    [OpCode.SET_PROP]: { name: "SET_PROP", operands: "const16" },
    [OpCode.CONSTRUCT]: { name: "CONSTRUCT", operands: "const16_u8" },
    [OpCode.ENUM]: { name: "ENUM", operands: "const16" },
    [OpCode.BUILD_ENUM]: { name: "BUILD_ENUM", operands: "const16_u8" },
    [OpCode.IS_VARIANT]: { name: "IS_VARIANT", operands: "const16" },
    [OpCode.GET_VARIANT_FIELD]: { name: "GET_VARIANT_FIELD", operands: "const16" },
    [OpCode.INVOKE]: { name: "INVOKE", operands: "const16_u8" },
    [OpCode.IMPORT_BUILTIN]: { name: "IMPORT_BUILTIN", operands: "const16" },
};
export class Chunk {
    code = [];
    constants = [];
    locations = [];
    emit(byte, loc = NO_LOC) {
        if (byte < 0 || byte > 0xff) {
            throw new RangeError(`Byte operand out of range (0..255): ${byte}`);
        }
        const offset = this.code.length;
        this.code.push(byte & 0xff);
        this.locations.push(loc);
        return offset;
    }
    emitOp(op, loc = NO_LOC) {
        return this.emit(op, loc);
    }
    emitU8(value, loc = NO_LOC) {
        this.emit(value, loc);
    }
    emitU16(value, loc = NO_LOC) {
        if (value < 0 || value > 0xffff) {
            throw new RangeError(`u16 operand out of range (0..65535): ${value}`);
        }
        this.emit((value >> 8) & 0xff, loc);
        this.emit(value & 0xff, loc);
    }
    emitOpU8(op, operand, loc = NO_LOC) {
        this.emitOp(op, loc);
        this.emitU8(operand, loc);
    }
    emitOpU16(op, operand, loc = NO_LOC) {
        this.emitOp(op, loc);
        this.emitU16(operand, loc);
    }
    emitOpU16U8(op, u16, u8, loc = NO_LOC) {
        this.emitOp(op, loc);
        this.emitU16(u16, loc);
        this.emitU8(u8, loc);
    }
    addConstant(value) {
        const idx = this.constants.length;
        if (idx > 0xffff) {
            throw new RangeError("Too many constants in a single chunk (max 65535).");
        }
        this.constants.push(value);
        return idx;
    }
    emitConstant(value, loc = NO_LOC) {
        const idx = this.addConstant(value);
        this.emitOpU16(OpCode.CONST, idx, loc);
        return idx;
    }
    /**
     * Emits a forward jump with a 2-byte placeholder and returns the patch offset.
     * Call `patchJump(offset)` once the target instruction position is known.
     */
    emitJump(op, loc = NO_LOC) {
        this.emitOp(op, loc);
        const patchOffset = this.code.length;
        this.emit(0xff, loc);
        this.emit(0xff, loc);
        return patchOffset;
    }
    patchJump(patchOffset) {
        const distance = this.code.length - patchOffset - 2;
        if (distance < 0 || distance > 0xffff) {
            throw new RangeError(`Jump distance out of range: ${distance}`);
        }
        this.code[patchOffset] = (distance >> 8) & 0xff;
        this.code[patchOffset + 1] = distance & 0xff;
    }
    /**
     * Emits a backward `LOOP` jump back to `loopStart`.
     */
    emitLoop(loopStart, loc = NO_LOC) {
        this.emitOp(OpCode.LOOP, loc);
        const distance = this.code.length - loopStart + 2;
        if (distance < 0 || distance > 0xffff) {
            throw new RangeError(`Loop body too large: ${distance}`);
        }
        this.emitU16(distance, loc);
    }
    readU8(offset) {
        return this.code[offset];
    }
    readU16(offset) {
        return (this.code[offset] << 8) | this.code[offset + 1];
    }
    locationAt(offset) {
        return this.locations[offset] ?? NO_LOC;
    }
}
