import { NO_LOC, OpCode } from "./bytecode.js";
import { RuntimeError, asBigInt, asIndex, asNumber, castNumeric, coerceToKind, commonNumericKind, execBinary, execCompare, execFactorial, isNumVal, negateValue, toIterableItems, valueKey, valueToString, execApproxEqual, cloneValue, } from "./ops.js";
import { getBuiltinProp, loadBuiltinModule, registerCollectionConstructors, registerBuiltinErrors } from "./stdlib.js";
import { V } from "./value.js";
export { RuntimeError, valueToString };
class VMThrownValue {
    value;
    loc;
    constructor(value, loc) {
        this.value = value;
        this.loc = loc;
    }
}
export class VM {
    stack = [];
    frames = [];
    globals = new Map();
    stdout;
    maxSteps;
    maxCallDepth;
    handlers = [];
    onPlot;
    readFile;
    writeFile;
    steps = 0;
    invokeBound = (callee, args, loc) => this.invokeCallback(callee, args, loc);
    constructor(options = {}) {
        this.stdout = options.stdout ?? ((text) => console.log(text));
        this.maxSteps = options.maxSteps ?? 1_000_000;
        this.maxCallDepth = options.maxCallDepth ?? 1024;
        this.onPlot = options.onPlot;
        this.readFile = options.readFile;
        this.writeFile = options.writeFile;
        registerCollectionConstructors(this.globals);
        registerBuiltinErrors(this.globals);
    }
    getGlobal(name) {
        return this.globals.get(name);
    }
    captureLocal(frame, slot) {
        const existing = frame.openUpvalues.find((uv) => uv.slot === slot);
        if (existing)
            return existing;
        const uv = { locals: frame.locals, slot };
        frame.openUpvalues.push(uv);
        return uv;
    }
    closeUpvalues(frame, fromSlot) {
        if (frame.openUpvalues.length === 0)
            return;
        let writeIdx = 0;
        for (let i = 0; i < frame.openUpvalues.length; i++) {
            const uv = frame.openUpvalues[i];
            if (uv.slot >= fromSlot) {
                uv.locals = [uv.locals[uv.slot]];
                uv.slot = 0;
            }
            else {
                frame.openUpvalues[writeIdx++] = uv;
            }
        }
        frame.openUpvalues.length = writeIdx;
    }
    execLoop(stopFrameDepth, stopHandlerDepth) {
        let frame = this.frames[this.frames.length - 1];
        let chunk = frame.closure.proto.chunk;
        const syncFrame = () => {
            frame = this.frames[this.frames.length - 1];
            chunk = frame.closure.proto.chunk;
        };
        const pushOrAutoInvoke = (val, loc) => {
            if (val.kind === "Function" && !val.proto.hasParens) {
                this.pushCallFrame(val, [], loc);
                syncFrame();
            }
            else {
                this.stack.push(val);
            }
        };
        const readU8 = () => chunk.code[frame.ip++];
        const readU16 = () => {
            const val = (chunk.code[frame.ip] << 8) | chunk.code[frame.ip + 1];
            frame.ip += 2;
            return val;
        };
        const readStringConst = () => {
            const c = chunk.constants[readU16()];
            if (!c || c.kind !== "String") {
                throw new RuntimeError("Corrupt bytecode: expected string constant.", chunk.locationAt(frame.ip), "Fatal");
            }
            return c.value;
        };
        while (this.frames.length > stopFrameDepth) {
            if (frame.ip >= chunk.code.length)
                return V.void;
            if (++this.steps > this.maxSteps) {
                throw new RuntimeError(`Execution exceeded limit of ${this.maxSteps} instructions.`, chunk.locationAt(frame.ip), "Fatal");
            }
            const opOffset = frame.ip;
            const op = readU8();
            const loc = chunk.locationAt(opOffset);
            try {
                switch (op) {
                    case OpCode.CONST:
                        this.stack.push(chunk.constants[readU16()]);
                        break;
                    case OpCode.NONE:
                        this.stack.push(V.none);
                        break;
                    case OpCode.VOID:
                        this.stack.push(V.void);
                        break;
                    case OpCode.TRUE:
                        this.stack.push(V.bool(true));
                        break;
                    case OpCode.FALSE:
                        this.stack.push(V.bool(false));
                        break;
                    case OpCode.POP:
                        this.stack.pop();
                        break;
                    case OpCode.DUP:
                        this.stack.push(this.stack[this.stack.length - 1]);
                        break;
                    case OpCode.DUP_N: {
                        const count = readU8();
                        const start = this.stack.length - count;
                        for (let i = 0; i < count; i++) {
                            this.stack.push(this.stack[start + i]);
                        }
                        break;
                    }
                    case OpCode.MAKE_INOUT:
                        this.stack.push({ kind: "InoutBox", value: cloneValue(this.pop(loc)) });
                        break;
                    case OpCode.GET_LOCAL: {
                        const slot = readU16();
                        const raw = frame.locals[slot];
                        pushOrAutoInvoke(raw.kind === "InoutBox" ? raw.value : raw, loc);
                        break;
                    }
                    case OpCode.SET_LOCAL: {
                        const slot = readU16();
                        const rawVal = this.pop(loc);
                        if (rawVal.kind === "InoutBox") {
                            frame.locals[slot] = rawVal;
                            this.stack.push(rawVal);
                        }
                        else {
                            const val = cloneValue(rawVal);
                            const existing = frame.locals[slot];
                            if (existing && existing.kind === "InoutBox") {
                                existing.value = val;
                            }
                            else {
                                frame.locals[slot] = val;
                            }
                            this.stack.push(cloneValue(val));
                        }
                        break;
                    }
                    case OpCode.GET_UPVALUE: {
                        const idx = readU16();
                        const uv = frame.closure.upvalues[idx];
                        pushOrAutoInvoke(uv.locals[uv.slot], loc);
                        break;
                    }
                    case OpCode.SET_UPVALUE: {
                        const idx = readU16();
                        const uv = frame.closure.upvalues[idx];
                        const val = cloneValue(this.pop(loc));
                        uv.locals[uv.slot] = val;
                        this.stack.push(cloneValue(val));
                        break;
                    }
                    case OpCode.CLOSE_UPVALUE: {
                        const fromSlot = readU16();
                        this.closeUpvalues(frame, fromSlot);
                        break;
                    }
                    case OpCode.DEFINE_GLOBAL: {
                        const name = readStringConst();
                        this.globals.set(name, cloneValue(this.pop(loc)));
                        break;
                    }
                    case OpCode.GET_GLOBAL: {
                        const name = readStringConst();
                        const val = this.globals.get(name);
                        if (val === undefined) {
                            throw new RuntimeError(`Undefined global '${name}'.`, loc);
                        }
                        pushOrAutoInvoke(val, loc);
                        break;
                    }
                    case OpCode.SET_GLOBAL: {
                        const name = readStringConst();
                        const val = cloneValue(this.pop(loc));
                        this.globals.set(name, val);
                        this.stack.push(cloneValue(val));
                        break;
                    }
                    case OpCode.CAST_NUM: {
                        const tag = readU8();
                        this.stack.push(castNumeric(this.pop(loc), tag, loc));
                        break;
                    }
                    case OpCode.JUMP: {
                        const dist = readU16();
                        frame.ip += dist;
                        break;
                    }
                    case OpCode.JUMP_IF_FALSE: {
                        const dist = readU16();
                        const cond = this.pop(loc);
                        if (cond.kind === "Boolean" && !cond.value)
                            frame.ip += dist;
                        break;
                    }
                    case OpCode.JUMP_IF_TRUE: {
                        const dist = readU16();
                        const cond = this.pop(loc);
                        if (cond.kind === "Boolean" && cond.value)
                            frame.ip += dist;
                        break;
                    }
                    case OpCode.LOOP: {
                        const dist = readU16();
                        frame.ip -= dist;
                        break;
                    }
                    case OpCode.PUSH_HANDLER: {
                        const dist = readU16();
                        this.handlers.push({
                            frameDepth: this.frames.length,
                            stackDepth: this.stack.length,
                            catchIp: frame.ip + dist,
                        });
                        break;
                    }
                    case OpCode.POP_HANDLER: {
                        this.handlers.pop();
                        break;
                    }
                    case OpCode.THROW: {
                        const errVal = this.pop(loc);
                        this.throwValue(errVal, loc, stopHandlerDepth, syncFrame);
                        break;
                    }
                    case OpCode.ADD:
                    case OpCode.SUB:
                    case OpCode.MUL:
                    case OpCode.DIV:
                    case OpCode.INT_DIV:
                    case OpCode.MOD:
                    case OpCode.POW:
                    case OpCode.CROSS:
                    case OpCode.BIT_AND:
                    case OpCode.BIT_OR:
                    case OpCode.BIT_XOR:
                    case OpCode.SHL:
                    case OpCode.SHR:
                    case OpCode.UNION:
                    case OpCode.INTER:
                    case OpCode.SET_DIFF: {
                        const b = this.pop(loc);
                        const a = this.pop(loc);
                        this.stack.push(execBinary(op, a, b, loc));
                        break;
                    }
                    case OpCode.NEG:
                        this.stack.push(negateValue(this.pop(loc), loc));
                        break;
                    case OpCode.POS:
                        break;
                    case OpCode.NOT: {
                        const a = this.pop(loc);
                        if (a.kind !== "Boolean")
                            throw new RuntimeError("Expected Boolean for '!'.", loc);
                        this.stack.push(V.bool(!a.value));
                        break;
                    }
                    case OpCode.BIT_NOT: {
                        const a = this.pop(loc);
                        if (a.kind === "Int")
                            this.stack.push(V.int(~a.value));
                        else if (a.kind === "BigInt")
                            this.stack.push(V.bigint(~a.value));
                        else
                            throw new RuntimeError("Expected integer for '~'.", loc);
                        break;
                    }
                    case OpCode.FACTORIAL:
                        this.stack.push(execFactorial(this.pop(loc), loc));
                        break;
                    case OpCode.EQ:
                    case OpCode.NEQ:
                    case OpCode.APPROX_EQ:
                    case OpCode.LT:
                    case OpCode.LE:
                    case OpCode.GT:
                    case OpCode.GE:
                    case OpCode.IN: {
                        const b = this.pop(loc);
                        const a = this.pop(loc);
                        this.stack.push(V.bool(execCompare(op, a, b, loc)));
                        break;
                    }
                    case OpCode.APPROX_EQ_TOL: {
                        const tolVal = this.pop(loc);
                        const b = this.pop(loc);
                        const a = this.pop(loc);
                        if (!isNumVal(tolVal) || tolVal.kind === "Complex") {
                            throw new RuntimeError(`Tolerance for '~=' must be a real number, got '${tolVal.kind}'.`, loc);
                        }
                        this.stack.push(V.bool(execApproxEqual(a, b, asNumber(tolVal), loc)));
                        break;
                    }
                    case OpCode.BUILD_LIST: {
                        const count = readU16();
                        const elements = this.popMany(count, loc).map(cloneValue);
                        this.stack.push({ kind: "List", elements });
                        break;
                    }
                    case OpCode.BUILD_RANGE: {
                        const flags = readU8();
                        const inclusive = (flags & 1) !== 0;
                        const hasStep = (flags & 2) !== 0;
                        const stepVal = hasStep ? this.pop(loc) : undefined;
                        const endVal = this.pop(loc);
                        const startVal = this.pop(loc);
                        this.stack.push(this.buildRange(startVal, endVal, stepVal, inclusive, loc));
                        break;
                    }
                    case OpCode.BUILD_SET: {
                        const count = readU16();
                        const items = this.popMany(count, loc);
                        const elements = new Map();
                        for (const item of items) {
                            const copy = cloneValue(item);
                            elements.set(valueKey(copy), copy);
                        }
                        this.stack.push({ kind: "Set", elements });
                        break;
                    }
                    case OpCode.BUILD_MAP: {
                        const pairCount = readU16();
                        const raw = this.popMany(pairCount * 2, loc);
                        const entries = new Map();
                        for (let i = 0; i < raw.length; i += 2) {
                            const key = cloneValue(raw[i]);
                            entries.set(valueKey(raw[i]), { key, value: cloneValue(raw[i + 1]) });
                        }
                        this.stack.push({ kind: "Map", entries });
                        break;
                    }
                    case OpCode.BUILD_VEC: {
                        const count = readU16();
                        const raw = this.popMany(count, loc);
                        const kind = commonNumericKind(raw, loc);
                        this.stack.push({ kind: "Vector", data: raw.map((el) => coerceToKind(el, kind, loc)), elemKind: kind });
                        break;
                    }
                    case OpCode.BUILD_MAT: {
                        const rows = readU16();
                        const cols = readU16();
                        const raw = this.popMany(rows * cols, loc);
                        const kind = commonNumericKind(raw, loc);
                        this.stack.push({
                            kind: "Matrix",
                            rows,
                            cols,
                            data: raw.map((el) => coerceToKind(el, kind, loc)),
                        });
                        break;
                    }
                    case OpCode.BUILD_TUPLE: {
                        const count = readU16();
                        const elements = new Array(count);
                        for (let i = count - 1; i >= 0; i--)
                            elements[i] = cloneValue(this.pop(loc));
                        this.stack.push({ kind: "Tuple", elements });
                        break;
                    }
                    case OpCode.INDEX_GET: {
                        const idxCount = readU8();
                        const indexes = this.popMany(idxCount, loc);
                        const obj = this.pop(loc);
                        this.stack.push(this.execIndexGet(obj, indexes, loc));
                        break;
                    }
                    case OpCode.INDEX_SET: {
                        const idxCount = readU8();
                        const value = cloneValue(this.pop(loc));
                        const indexes = this.popMany(idxCount, loc);
                        const obj = this.pop(loc);
                        this.execIndexSet(obj, indexes, value, loc);
                        this.stack.push(cloneValue(value));
                        break;
                    }
                    case OpCode.SLICE: {
                        const flags = readU8();
                        const endVal = (flags & 2) !== 0 ? this.pop(loc) : undefined;
                        const startVal = (flags & 1) !== 0 ? this.pop(loc) : undefined;
                        const obj = this.pop(loc);
                        this.stack.push(this.execSlice(obj, startVal, endVal, loc));
                        break;
                    }
                    case OpCode.ITER_INIT: {
                        const iterable = this.pop(loc);
                        this.stack.push({
                            kind: "Iterator",
                            items: toIterableItems(iterable, loc),
                            index: 0,
                        });
                        break;
                    }
                    case OpCode.ITER_RANGE: {
                        const flags = readU8();
                        const inclusive = (flags & 1) !== 0;
                        const hasStep = (flags & 2) !== 0;
                        const stepVal = hasStep ? this.pop(loc) : undefined;
                        const endVal = this.pop(loc);
                        const startVal = this.pop(loc);
                        this.stack.push(this.createRangeIterator(startVal, endVal, stepVal, inclusive, loc));
                        break;
                    }
                    case OpCode.ITER_NEXT: {
                        const dist = readU16();
                        const iter = this.pop(loc);
                        if (iter.kind === "Iterator") {
                            if (iter.index < iter.items.length) {
                                this.stack.push(iter.items[iter.index++]);
                            }
                            else {
                                frame.ip += dist;
                            }
                        }
                        else if (iter.kind === "RangeIterator") {
                            const nextVal = this.nextRangeValue(iter.state);
                            if (nextVal !== undefined) {
                                this.stack.push(nextVal);
                            }
                            else {
                                frame.ip += dist;
                            }
                        }
                        else {
                            throw new RuntimeError("Corrupt bytecode: expected Iterator.", loc, "Fatal");
                        }
                        break;
                    }
                    case OpCode.CLONE:
                        this.stack.push(cloneValue(this.pop(loc)));
                        break;
                    case OpCode.TRAIT: {
                        const name = readStringConst();
                        this.stack.push({ kind: "Trait", name });
                        break;
                    }
                    case OpCode.STRUCT: {
                        const name = readStringConst();
                        this.stack.push({
                            kind: "Struct",
                            struct: {
                                name,
                                traits: new Set(),
                                methods: new Map(),
                                staticFields: new Map(),
                                staticMethods: new Map(),
                            },
                        });
                        break;
                    }
                    case OpCode.ENUM: {
                        const name = readStringConst();
                        this.stack.push({
                            kind: "Enum",
                            enumType: {
                                name,
                                traits: new Set(),
                                methods: new Map(),
                                staticFields: new Map(),
                                staticMethods: new Map(),
                            },
                        });
                        break;
                    }
                    case OpCode.BUILD_ENUM: {
                        const variant = readStringConst();
                        const fieldCount = readU8();
                        const raw = this.popMany(fieldCount * 2, loc);
                        const enumVal = this.pop(loc);
                        if (enumVal.kind !== "Enum") {
                            throw new RuntimeError("Corrupt bytecode: BUILD_ENUM expects Enum on stack.", loc, "Fatal");
                        }
                        const fields = new Map();
                        for (let i = 0; i < raw.length; i += 2) {
                            const k = raw[i];
                            if (k.kind !== "String") {
                                throw new RuntimeError("Corrupt bytecode: BUILD_ENUM expects String field name.", loc, "Fatal");
                            }
                            fields.set(k.value, cloneValue(raw[i + 1]));
                        }
                        this.stack.push({ kind: "EnumValue", enumType: enumVal.enumType, variant, fields });
                        break;
                    }
                    case OpCode.IS_VARIANT: {
                        const variant = readStringConst();
                        const target = this.pop(loc);
                        const val = this.pop(loc);
                        const match = target.kind === "Enum" &&
                            val.kind === "EnumValue" &&
                            val.enumType === target.enumType &&
                            val.variant === variant;
                        this.stack.push(V.bool(match));
                        break;
                    }
                    case OpCode.GET_VARIANT_FIELD: {
                        const fieldName = readStringConst();
                        const val = this.pop(loc);
                        if (val.kind !== "EnumValue" || !val.fields.has(fieldName)) {
                            throw new RuntimeError(`Corrupt bytecode: variant field '${fieldName}' not found on '${val.kind}'.`, loc, "Fatal");
                        }
                        this.stack.push(val.fields.get(fieldName));
                        break;
                    }
                    case OpCode.ATTACH_TRAIT: {
                        const traitName = readStringConst();
                        const targetVal = this.peek(0, loc);
                        if (targetVal.kind === "Struct") {
                            targetVal.struct.traits.add(traitName);
                        }
                        else if (targetVal.kind === "Enum") {
                            targetVal.enumType.traits.add(traitName);
                        }
                        else {
                            throw new RuntimeError("Corrupt bytecode: ATTACH_TRAIT expects Struct or Enum on stack.", loc, "Fatal");
                        }
                        break;
                    }
                    case OpCode.FIELD_INIT: {
                        const fnConst = chunk.constants[readU16()];
                        const stVal = this.peek(0, loc);
                        if (!fnConst || fnConst.kind !== "Function" || stVal.kind !== "Struct") {
                            throw new RuntimeError("Corrupt bytecode: invalid FIELD_INIT.", loc, "Fatal");
                        }
                        stVal.struct.fieldInit = fnConst.proto;
                        break;
                    }
                    case OpCode.METHOD: {
                        const methodName = readStringConst();
                        const methodVal = this.pop(loc);
                        const targetVal = this.peek(0, loc);
                        if (targetVal.kind === "Struct") {
                            targetVal.struct.methods.set(methodName, methodVal);
                        }
                        else if (targetVal.kind === "Enum") {
                            targetVal.enumType.methods.set(methodName, methodVal);
                        }
                        else {
                            throw new RuntimeError("Corrupt bytecode: METHOD expects Struct or Enum on stack.", loc, "Fatal");
                        }
                        break;
                    }
                    case OpCode.STATIC_METHOD: {
                        const methodName = readStringConst();
                        const methodVal = this.pop(loc);
                        const targetVal = this.peek(0, loc);
                        if (targetVal.kind === "Struct") {
                            targetVal.struct.staticMethods.set(methodName, methodVal);
                        }
                        else if (targetVal.kind === "Enum") {
                            targetVal.enumType.staticMethods.set(methodName, methodVal);
                        }
                        else {
                            throw new RuntimeError("Corrupt bytecode: STATIC_METHOD expects Struct or Enum on stack.", loc, "Fatal");
                        }
                        break;
                    }
                    case OpCode.CONSTRUCT: {
                        const initName = readStringConst();
                        const argc = readU8();
                        const args = this.popMany(argc, loc);
                        const callee = this.pop(loc);
                        if (callee.kind !== "Struct") {
                            throw new RuntimeError(`Cannot construct non-struct value '${callee.kind}'.`, loc);
                        }
                        this.instantiateStruct(callee.struct, initName, args, loc, syncFrame);
                        break;
                    }
                    case OpCode.IS_INSTANCE: {
                        const target = this.pop(loc);
                        const val = this.pop(loc);
                        let match = false;
                        if (val.kind === "Instance") {
                            if (target.kind === "Struct")
                                match = val.struct === target.struct;
                            else if (target.kind === "Trait")
                                match = val.struct.traits.has(target.name);
                        }
                        else if (val.kind === "EnumValue") {
                            if (target.kind === "Enum")
                                match = val.enumType === target.enumType;
                            else if (target.kind === "Trait")
                                match = val.enumType.traits.has(target.name);
                        }
                        this.stack.push(V.bool(match));
                        break;
                    }
                    case OpCode.GET_PROP: {
                        const prop = readStringConst();
                        const obj = this.pop(loc);
                        if (obj.kind === "Struct") {
                            if (obj.struct.staticFields.has(prop)) {
                                this.stack.push(obj.struct.staticFields.get(prop));
                                break;
                            }
                            const sMethod = obj.struct.staticMethods.get(prop);
                            if (sMethod && sMethod.kind === "Function") {
                                if (!sMethod.proto.hasParens) {
                                    this.pushCallFrame(sMethod, [], loc);
                                    syncFrame();
                                }
                                else {
                                    this.stack.push(sMethod);
                                }
                                break;
                            }
                        }
                        if (obj.kind === "Enum") {
                            if (obj.enumType.staticFields.has(prop)) {
                                this.stack.push(obj.enumType.staticFields.get(prop));
                                break;
                            }
                            const sMethod = obj.enumType.staticMethods.get(prop);
                            if (sMethod && sMethod.kind === "Function") {
                                if (!sMethod.proto.hasParens) {
                                    this.pushCallFrame(sMethod, [], loc);
                                    syncFrame();
                                }
                                else {
                                    this.stack.push(sMethod);
                                }
                                break;
                            }
                        }
                        if (obj.kind === "Instance") {
                            if (obj.fields.has(prop)) {
                                this.stack.push(obj.fields.get(prop));
                                break;
                            }
                            const method = obj.struct.methods.get(prop);
                            if (method && method.kind === "Function") {
                                if (!method.proto.hasParens) {
                                    this.pushCallFrame(method, [obj], loc);
                                    syncFrame();
                                }
                                else {
                                    this.stack.push({ kind: "BoundMethod", receiver: obj, method });
                                }
                                break;
                            }
                        }
                        if (obj.kind === "EnumValue") {
                            const method = obj.enumType.methods.get(prop);
                            if (method && method.kind === "Function") {
                                if (!method.proto.hasParens) {
                                    this.pushCallFrame(method, [obj], loc);
                                    syncFrame();
                                }
                                else {
                                    this.stack.push({ kind: "BoundMethod", receiver: obj, method });
                                }
                                break;
                            }
                        }
                        if (obj.kind === "Tuple" && /^\d+$/.test(prop)) {
                            const idx = Number(prop);
                            if (idx < 0 || idx >= obj.elements.length) {
                                throw new RuntimeError(`Tuple index '.${prop}' out of bounds (length ${obj.elements.length}).`, loc, "BoundsError");
                            }
                            this.stack.push(obj.elements[idx]);
                            break;
                        }
                        this.stack.push(getBuiltinProp(obj, prop, loc, this.invokeBound));
                        break;
                    }
                    case OpCode.SET_PROP: {
                        const prop = readStringConst();
                        const val = cloneValue(this.pop(loc));
                        const obj = this.pop(loc);
                        if (obj.kind === "Struct") {
                            obj.struct.staticFields.set(prop, val);
                            this.stack.push(cloneValue(val));
                            break;
                        }
                        if (obj.kind === "Enum") {
                            obj.enumType.staticFields.set(prop, val);
                            this.stack.push(cloneValue(val));
                            break;
                        }
                        if (obj.kind === "Tuple" && /^\d+$/.test(prop)) {
                            const idx = Number(prop);
                            if (idx < 0 || idx >= obj.elements.length) {
                                throw new RuntimeError(`Tuple index '.${prop}' out of bounds (length ${obj.elements.length}).`, loc, "BoundsError");
                            }
                            const copy = cloneValue(val);
                            obj.elements[idx] = copy;
                            this.stack.push(cloneValue(copy));
                            break;
                        }
                        if (obj.kind !== "Instance") {
                            throw new RuntimeError(`Cannot set property '${prop}' on '${obj.kind}'.`, loc);
                        }
                        obj.fields.set(prop, val);
                        this.stack.push(cloneValue(val));
                        break;
                    }
                    case OpCode.CLOSURE: {
                        const fnConst = chunk.constants[readU16()];
                        if (!fnConst || fnConst.kind !== "Function") {
                            throw new RuntimeError("Corrupt bytecode: expected Function prototype.", loc, "Fatal");
                        }
                        const upvalues = fnConst.proto.upvalues.map((desc) => desc.isLocal
                            ? this.captureLocal(frame, desc.index)
                            : frame.closure.upvalues[desc.index]);
                        this.stack.push({ kind: "Function", proto: fnConst.proto, upvalues });
                        break;
                    }
                    case OpCode.CALL: {
                        const argc = readU8();
                        const args = this.popMany(argc, loc);
                        const callee = this.pop(loc);
                        if (callee.kind === "NativeFunc") {
                            this.stack.push(callee.fn(args, loc));
                        }
                        else if (callee.kind === "Function") {
                            this.pushCallFrame(callee, args.map(cloneValue), loc);
                            syncFrame();
                        }
                        else if (callee.kind === "BoundMethod") {
                            if (callee.method.kind !== "Function") {
                                throw new RuntimeError("Corrupt BoundMethod.", loc);
                            }
                            this.pushCallFrame(callee.method, [callee.receiver, ...args.map(cloneValue)], loc);
                            syncFrame();
                        }
                        else if (callee.kind === "Struct") {
                            this.instantiateStruct(callee.struct, "init$()", args, loc, syncFrame);
                        }
                        else {
                            throw new RuntimeError(`Cannot call value of type '${callee.kind}'.`, loc);
                        }
                        break;
                    }
                    case OpCode.IMPORT_BUILTIN: {
                        const modName = readStringConst();
                        loadBuiltinModule(modName, this.globals, this.stdout, loc, this.invokeBound, this.onPlot, this.readFile, this.writeFile);
                        break;
                    }
                    case OpCode.RETURN: {
                        const result = this.stack.pop() ?? V.void;
                        const finished = this.frames.pop();
                        this.closeUpvalues(finished, 0);
                        while (this.handlers.length > 0 &&
                            this.handlers[this.handlers.length - 1].frameDepth > this.frames.length) {
                            this.handlers.pop();
                        }
                        this.stack.length = finished.stackBase;
                        const finalVal = finished.returnOverride ?? cloneValue(result);
                        if (this.frames.length === stopFrameDepth)
                            return finalVal;
                        if (!finished.discardReturn) {
                            this.stack.push(finalVal);
                        }
                        syncFrame();
                        break;
                    }
                    default:
                        throw new RuntimeError(`Opcode '${OpCode[op] ?? op}' not implemented yet.`, loc, "Fatal");
                }
            }
            catch (err) {
                if (err instanceof VMThrownValue) {
                    if (this.handlers.length <= stopHandlerDepth)
                        throw err;
                    this.throwValue(err.value, err.loc, stopHandlerDepth, syncFrame);
                    continue;
                }
                if (err instanceof RuntimeError && err.errorKind !== "Fatal") {
                    if (this.handlers.length > stopHandlerDepth) {
                        const errObj = this.makeBuiltinErrorInstance(err.errorKind, err.detail);
                        this.throwValue(errObj, err.loc, stopHandlerDepth, syncFrame);
                        continue;
                    }
                    if (stopHandlerDepth > 0 && this.handlers.length > 0) {
                        const errObj = this.makeBuiltinErrorInstance(err.errorKind, err.detail);
                        throw new VMThrownValue(errObj, err.loc);
                    }
                }
                throw err;
            }
        }
        return V.void;
    }
    run(proto) {
        this.steps = 0;
        this.stack.length = 0;
        this.frames.length = 0;
        this.handlers.length = 0;
        const rootClosure = { kind: "Function", proto, upvalues: [] };
        this.pushCallFrame(rootClosure, [], NO_LOC);
        return this.execLoop(0, 0);
    }
    pop(loc) {
        const v = this.stack.pop();
        if (!v)
            throw new RuntimeError("VM stack underflow.", loc, "Fatal");
        return v;
    }
    popMany(count, loc) {
        if (count === 0)
            return [];
        if (this.stack.length < count)
            throw new RuntimeError("VM stack underflow.", loc, "Fatal");
        return this.stack.splice(this.stack.length - count, count);
    }
    peek(distance, loc) {
        const idx = this.stack.length - 1 - distance;
        if (idx < 0)
            throw new RuntimeError("VM stack underflow.", loc, "Fatal");
        return this.stack[idx];
    }
    pushCallFrame(fn, args, loc, opts) {
        if (this.frames.length >= this.maxCallDepth) {
            throw new RuntimeError(`Stack overflow: maximum call depth (${this.maxCallDepth}) exceeded.`, loc, "Fatal");
        }
        const locals = new Array(fn.proto.localCount).fill(V.void);
        for (let i = 0; i < args.length; i++) {
            locals[i] = args[i];
        }
        this.frames.push({
            closure: fn,
            openUpvalues: [],
            locals,
            stackBase: opts?.stackBase ?? this.stack.length,
            returnOverride: opts?.returnOverride,
            discardReturn: opts?.discardReturn,
            ip: 0,
        });
    }
    createRangeIterator(startVal, endVal, stepVal, inclusive, loc) {
        const parts = stepVal ? [startVal, endVal, stepVal] : [startVal, endVal];
        const kind = commonNumericKind(parts, loc);
        if (kind === "BigInt") {
            const start = asBigInt(startVal);
            const end = asBigInt(endVal);
            const step = stepVal ? asBigInt(stepVal) : 1n;
            if (step === 0n)
                throw new RuntimeError("Range step cannot be zero.", loc, "ValueError");
            return {
                kind: "RangeIterator",
                state: { elemKind: "BigInt", cur: start, end, step, inclusive },
            };
        }
        const start = asNumber(startVal);
        const end = asNumber(endVal);
        const step = stepVal ? asNumber(stepVal) : 1;
        if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step)) {
            throw new RuntimeError("Range bounds and step must be finite numbers.", loc, "MathError");
        }
        if (step === 0)
            throw new RuntimeError("Range step cannot be zero.", loc, "ValueError");
        const elemKind = kind === "Int" ? "Int" : kind === "Float" ? "Float" : "Double";
        const eps = elemKind === "Int"
            ? 0
            : Math.min(Math.abs(step) * 1e-3, 1e-11 * Math.max(Math.abs(start), Math.abs(end), Math.abs(step)));
        return {
            kind: "RangeIterator",
            state: { elemKind, start, end, step, inclusive, eps, count: 0 },
        };
    }
    nextRangeValue(state) {
        if (state.elemKind === "BigInt") {
            const hasNext = state.step > 0n
                ? state.inclusive ? state.cur <= state.end : state.cur < state.end
                : state.inclusive ? state.cur >= state.end : state.cur > state.end;
            if (!hasNext)
                return undefined;
            const val = V.bigint(state.cur);
            state.cur += state.step;
            return val;
        }
        const cur = state.start + state.count * state.step;
        const hasNext = state.step > 0
            ? state.inclusive ? cur <= state.end + state.eps : cur < state.end - state.eps
            : state.inclusive ? cur >= state.end - state.eps : cur > state.end + state.eps;
        if (!hasNext)
            return undefined;
        state.count++;
        if (state.elemKind === "Int")
            return V.int(cur);
        if (state.elemKind === "Float")
            return V.float(cur);
        return V.double(cur);
    }
    buildRange(startVal, endVal, stepVal, inclusive, loc) {
        const iter = this.createRangeIterator(startVal, endVal, stepVal, inclusive, loc);
        const elements = [];
        while (true) {
            const val = this.nextRangeValue(iter.state);
            if (val === undefined)
                break;
            if (elements.length >= this.maxSteps) {
                throw new RuntimeError("Range exceeded maximum allowed length.", loc, "Fatal");
            }
            elements.push(val);
        }
        return { kind: "List", elements };
    }
    execIndexGet(obj, indexes, loc) {
        if (obj.kind === "List" || obj.kind === "Deque") {
            const idx = asIndex(indexes[0], loc);
            if (idx < 0 || idx >= obj.elements.length) {
                throw new RuntimeError(`Index ${idx} out of bounds (length ${obj.elements.length}).`, loc, "BoundsError");
            }
            return obj.elements[idx];
        }
        if (obj.kind === "Vector") {
            const idx = asIndex(indexes[0], loc);
            if (idx < 0 || idx >= obj.data.length) {
                throw new RuntimeError(`Vector index ${idx} out of bounds (length ${obj.data.length}).`, loc, "BoundsError");
            }
            return obj.data[idx];
        }
        if (obj.kind === "Matrix") {
            const r = asIndex(indexes[0], loc);
            if (r < 0 || r >= obj.rows) {
                throw new RuntimeError(`Matrix row ${r} out of bounds (rows ${obj.rows}).`, loc, "BoundsError");
            }
            if (indexes.length === 1) {
                return { kind: "Vector", data: obj.data.slice(r * obj.cols, (r + 1) * obj.cols) };
            }
            const c = asIndex(indexes[1], loc);
            if (c < 0 || c >= obj.cols) {
                throw new RuntimeError(`Matrix column ${c} out of bounds (cols ${obj.cols}).`, loc, "BoundsError");
            }
            return obj.data[r * obj.cols + c];
        }
        if (obj.kind === "Map") {
            const entry = obj.entries.get(valueKey(indexes[0]));
            if (!entry) {
                throw new RuntimeError(`Key '${valueToString(indexes[0])}' not found in Map.`, loc, "BoundsError");
            }
            return entry.value;
        }
        if (obj.kind === "String") {
            const idx = asIndex(indexes[0], loc);
            if (idx < 0 || idx >= obj.value.length) {
                throw new RuntimeError(`String index ${idx} out of bounds (length ${obj.value.length}).`, loc, "BoundsError");
            }
            return V.str(obj.value[idx]);
        }
        throw new RuntimeError(`Cannot index into '${obj.kind}'.`, loc);
    }
    execIndexSet(obj, indexes, value, loc) {
        if (obj.kind === "List" || obj.kind === "Deque") {
            const idx = asIndex(indexes[0], loc);
            if (idx < 0 || idx >= obj.elements.length) {
                throw new RuntimeError(`Index ${idx} out of bounds (length ${obj.elements.length}).`, loc, "BoundsError");
            }
            obj.elements[idx] = value;
            return;
        }
        if (obj.kind === "Vector") {
            const idx = asIndex(indexes[0], loc);
            if (idx < 0 || idx >= obj.data.length) {
                throw new RuntimeError(`Vector index ${idx} out of bounds (length ${obj.data.length}).`, loc, "BoundsError");
            }
            obj.data[idx] = value;
            return;
        }
        if (obj.kind === "Matrix") {
            const r = asIndex(indexes[0], loc);
            if (r < 0 || r >= obj.rows) {
                throw new RuntimeError(`Matrix row ${r} out of bounds (rows ${obj.rows}).`, loc, "BoundsError");
            }
            if (indexes.length === 1) {
                if (value.kind !== "Vector" || value.data.length !== obj.cols) {
                    throw new RuntimeError(`Expected Vector of length ${obj.cols} for matrix row assignment.`, loc, "ValueError");
                }
                for (let c = 0; c < obj.cols; c++)
                    obj.data[r * obj.cols + c] = value.data[c];
                return;
            }
            const c = asIndex(indexes[1], loc);
            if (c < 0 || c >= obj.cols) {
                throw new RuntimeError(`Matrix column ${c} out of bounds (cols ${obj.cols}).`, loc, "BoundsError");
            }
            obj.data[r * obj.cols + c] = value;
            return;
        }
        if (obj.kind === "Map") {
            const key = cloneValue(indexes[0]);
            obj.entries.set(valueKey(indexes[0]), { key, value });
            return;
        }
        throw new RuntimeError(`Cannot assign by index on '${obj.kind}'.`, loc);
    }
    execSlice(obj, startVal, endVal, loc) {
        const start = startVal ? asIndex(startVal, loc) : undefined;
        const end = endVal ? asIndex(endVal, loc) : undefined;
        if (obj.kind === "List") {
            return { kind: "List", elements: obj.elements.slice(start, end).map(cloneValue) };
        }
        if (obj.kind === "Vector") {
            return { kind: "Vector", data: obj.data.slice(start, end), elemKind: obj.elemKind };
        }
        if (obj.kind === "String") {
            return V.str(obj.value.slice(start, end));
        }
        throw new RuntimeError(`Cannot slice '${obj.kind}'.`, loc);
    }
    instantiateStruct(struct, initName, args, loc, syncFrame) {
        const instance = { kind: "Instance", struct, fields: new Map() };
        const initRaw = initName ? struct.methods.get(initName) : undefined;
        const initMethod = initRaw && initRaw.kind === "Function" ? initRaw : undefined;
        const hasFieldInit = struct.fieldInit !== undefined;
        if (!hasFieldInit && !initMethod) {
            this.stack.push(instance);
            return;
        }
        const totalFrames = (hasFieldInit ? 1 : 0) + (initMethod ? 1 : 0);
        if (this.frames.length + totalFrames > this.maxCallDepth) {
            throw new RuntimeError(`Stack overflow: maximum call depth (${this.maxCallDepth}) exceeded.`, loc, "Fatal");
        }
        const callerStackBase = this.stack.length;
        if (initMethod) {
            this.pushCallFrame(initMethod, [instance, ...args.map(cloneValue)], loc, {
                stackBase: callerStackBase,
                returnOverride: instance,
            });
        }
        if (struct.fieldInit) {
            const initClosure = {
                kind: "Function",
                proto: struct.fieldInit,
                upvalues: [],
            };
            this.pushCallFrame(initClosure, [instance], loc, {
                stackBase: callerStackBase,
                ...(!initMethod ? { returnOverride: instance } : { discardReturn: true }),
            });
        }
        syncFrame();
    }
    makeBuiltinErrorInstance(kind, message) {
        const stVal = this.globals.get(kind) ?? this.globals.get("ValueError");
        if (!stVal || stVal.kind !== "Struct") {
            throw new RuntimeError(message, NO_LOC, "Fatal");
        }
        return {
            kind: "Instance",
            struct: stVal.struct,
            fields: new Map([["message", V.str(message)]]),
        };
    }
    throwValue(errVal, loc, stopHandlerDepth, syncFrame) {
        if (this.handlers.length <= stopHandlerDepth) {
            if (stopHandlerDepth > 0) {
                throw new VMThrownValue(errVal, loc);
            }
            const detail = valueToString(errVal);
            throw new RuntimeError(`Uncaught ${detail}`, loc, "Fatal");
        }
        const handler = this.handlers.pop();
        for (let i = handler.frameDepth; i < this.frames.length; i++) {
            this.closeUpvalues(this.frames[i], 0);
        }
        this.frames.length = handler.frameDepth;
        this.stack.length = handler.stackDepth;
        syncFrame();
        this.frames[this.frames.length - 1].ip = handler.catchIp;
        this.stack.push(errVal);
    }
    invokeCallback(callee, args, loc) {
        if (callee.kind === "NativeFunc") {
            return callee.fn(args, loc);
        }
        const savedFrameDepth = this.frames.length;
        const savedHandlerDepth = this.handlers.length;
        const savedStackLen = this.stack.length;
        try {
            if (callee.kind === "Function") {
                this.pushCallFrame(callee, args.map(cloneValue), loc, { stackBase: savedStackLen });
            }
            else if (callee.kind === "BoundMethod") {
                if (callee.method.kind !== "Function") {
                    throw new RuntimeError("Corrupt BoundMethod.", loc, "Fatal");
                }
                this.pushCallFrame(callee.method, [callee.receiver, ...args.map(cloneValue)], loc, { stackBase: savedStackLen });
            }
            else {
                throw new RuntimeError(`Cannot call value of type '${callee.kind}'.`, loc, "Fatal");
            }
            return this.execLoop(savedFrameDepth, savedHandlerDepth);
        }
        catch (err) {
            for (let i = savedFrameDepth; i < this.frames.length; i++) {
                this.closeUpvalues(this.frames[i], 0);
            }
            this.frames.length = savedFrameDepth;
            this.handlers.length = savedHandlerDepth;
            this.stack.length = savedStackLen;
            throw err;
        }
    }
}
