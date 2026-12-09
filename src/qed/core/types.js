const NUMERIC_RANK = {
    Int: 0,
    BigInt: 1,
    Float: 2,
    Double: 3,
    Complex: 4,
};
export function isNumeric(t) {
    return t.kind === "Primitive" && NUMERIC_RANK[t.name] !== undefined;
}
export function isInteger(t) {
    return t.kind === "Primitive" && (t.name === "Int" || t.name === "BigInt");
}
export function isOrdered(t) {
    return isOrderedNumeric(t) || (t.kind === "Primitive" && t.name === "String");
}
export function isOrderedNumeric(t) {
    return isNumeric(t) && !(t.kind === "Primitive" && t.name === "Complex");
}
function isNominal(t) {
    return t.kind === "Struct" || t.kind === "Trait" || t.kind === "Enum";
}
/**
 * Strict subtyping where runtime value representations are directly compatible
 * without emitting a CAST_NUM conversion.
 */
export function isRepresentationSubtype(source, target, isSubclass) {
    if (target.kind === "Any") {
        return !(source.kind === "Primitive" && source.name === "Void");
    }
    if (source.kind === "Primitive" && source.name === "Never")
        return true;
    if (typeEquals(source, target))
        return true;
    if (target.kind === "Optional") {
        if (source.kind === "Primitive" && source.name === "None")
            return true;
        return isRepresentationSubtype(source, target.inner, isSubclass);
    }
    if (isNominal(source) && target.kind === "Trait" && isSubclass) {
        return isSubclass(source.name, target.name);
    }
    if (source.kind === "Function" && target.kind === "Function") {
        return (source.params.length === target.params.length &&
            source.params.every((p, i) => typeEquals(p, target.params[i])) &&
            inoutModesEqual(source.inoutParams, target.inoutParams, source.params.length) &&
            isRepresentationSubtype(source.returnType, target.returnType, isSubclass) &&
            isThrowsCompatible(source.throwsType, target.throwsType, isSubclass));
    }
    return false;
}
export function inoutModesEqual(a, b, len = Math.max(a?.length ?? 0, b?.length ?? 0)) {
    for (let i = 0; i < len; i++) {
        if (Boolean(a?.[i]) !== Boolean(b?.[i]))
            return false;
    }
    return true;
}
export function paramsEqual(a, b, inoutA, inoutB) {
    return (a.length === b.length &&
        a.every((t, i) => typeEquals(t, b[i])) &&
        inoutModesEqual(inoutA, inoutB, a.length));
}
export function mangleFuncName(name, params, inoutParams) {
    return `${name}$(${params
        .map((t, i) => (inoutParams?.[i] ? `inout ${typeToString(t)}` : typeToString(t)))
        .join(";")})`;
}
// Singleton helpers for common primitives
export const Types = {
    Any: { kind: "Any" },
    Int: { kind: "Primitive", name: "Int" },
    BigInt: { kind: "Primitive", name: "BigInt" },
    Float: { kind: "Primitive", name: "Float" },
    Double: { kind: "Primitive", name: "Double" },
    Complex: { kind: "Primitive", name: "Complex" },
    Boolean: { kind: "Primitive", name: "Boolean" },
    String: { kind: "Primitive", name: "String" },
    None: { kind: "Primitive", name: "None" },
    Void: { kind: "Primitive", name: "Void" },
    Never: { kind: "Primitive", name: "Never" },
};
export const optionalOf = (inner) => inner.kind === "Optional" ? inner : { kind: "Optional", inner };
export function typeToString(t) {
    switch (t.kind) {
        case "Any": return "Any";
        case "Primitive": return t.name;
        case "Optional": return `${typeToString(t.inner)}?`;
        case "List": return `List<${typeToString(t.element)}>`;
        case "Set": return `Set<${typeToString(t.element)}>`;
        case "Deque": return `Deque<${typeToString(t.element)}>`;
        case "Heap": return `Heap<${typeToString(t.element)}>`;
        case "Map": return `Map<${typeToString(t.key)}, ${typeToString(t.value)}>`;
        case "Vector": return `Vector<${typeToString(t.element)}>`;
        case "Matrix": return `Matrix<${typeToString(t.element)}>`;
        case "Struct": return t.name;
        case "Trait": return t.name;
        case "Enum": return t.name;
        case "Function": {
            const ps = t.params
                .map((p, i) => (t.inoutParams?.[i] ? `inout ${typeToString(p)}` : typeToString(p)))
                .join(", ");
            const th = t.throwsType ? ` throws ${typeToString(t.throwsType)}` : "";
            return `(${ps}) -> ${typeToString(t.returnType)}${th}`;
        }
    }
}
export function typeEquals(a, b) {
    if (a.kind !== b.kind)
        return false;
    switch (a.kind) {
        case "Any": return b.kind === "Any";
        case "Primitive": return a.name === b.name;
        case "Optional": return typeEquals(a.inner, b.inner);
        case "List":
        case "Set":
        case "Deque":
        case "Heap": return typeEquals(a.element, b.element);
        case "Map": {
            const bm = b;
            return typeEquals(a.key, bm.key) && typeEquals(a.value, bm.value);
        }
        case "Vector":
        case "Matrix": return typeEquals(a.element, b.element);
        case "Struct": return a.name === b.name;
        case "Trait": return a.name === b.name;
        case "Enum": return a.name === b.name;
        case "Function": {
            const bf = b;
            const throwsEq = (!a.throwsType && !bf.throwsType) ||
                (Boolean(a.throwsType) && Boolean(bf.throwsType) && typeEquals(a.throwsType, bf.throwsType));
            return (a.params.length === bf.params.length &&
                inoutModesEqual(a.inoutParams, bf.inoutParams, a.params.length) &&
                a.params.every((p, i) => typeEquals(p, bf.params[i])) &&
                typeEquals(a.returnType, bf.returnType) &&
                throwsEq);
        }
    }
}
/**
 * Returns the widened numeric type for any two numeric operands,
 * or `undefined` if either operand is non-numeric.
 */
export function promoteNumeric(a, b) {
    if (a.kind !== "Primitive" || b.kind !== "Primitive")
        return undefined;
    const rankA = NUMERIC_RANK[a.name];
    const rankB = NUMERIC_RANK[b.name];
    if (rankA === undefined || rankB === undefined)
        return undefined;
    // Preserve precision when mixing BigInt with 32-bit Float
    if ((a.name === "BigInt" && b.name === "Float") ||
        (a.name === "Float" && b.name === "BigInt")) {
        return Types.Double;
    }
    return rankA >= rankB ? a : b;
}
export function promoteInteger(a, b) {
    if (!isInteger(a) || !isInteger(b))
        return undefined;
    return promoteNumeric(a, b);
}
export function isAssignable(source, target, isSubclass) {
    if (target.kind === "Any") {
        return !(source.kind === "Primitive" && source.name === "Void");
    }
    if (source.kind === "Primitive" && source.name === "Never")
        return true;
    if (typeEquals(source, target))
        return true;
    if (target.kind === "Optional") {
        if (source.kind === "Primitive" && source.name === "None")
            return true;
        return isAssignable(source, target.inner, isSubclass);
    }
    if (isNominal(source) && target.kind === "Trait" && isSubclass) {
        return isSubclass(source.name, target.name);
    }
    if (source.kind === "Primitive" && target.kind === "Primitive") {
        const rankS = NUMERIC_RANK[source.name];
        const rankT = NUMERIC_RANK[target.name];
        if (rankS !== undefined && rankT !== undefined && rankS <= rankT) {
            return !(source.name === "BigInt" && target.name === "Float");
        }
    }
    if (source.kind === "Vector" && target.kind === "Vector") {
        return isAssignable(source.element, target.element, isSubclass);
    }
    if (source.kind === "Matrix" && target.kind === "Matrix") {
        return isAssignable(source.element, target.element, isSubclass);
    }
    if (source.kind === "Function" && target.kind === "Function") {
        return (source.params.length === target.params.length &&
            source.params.every((p, i) => typeEquals(p, target.params[i])) &&
            inoutModesEqual(source.inoutParams, target.inoutParams, source.params.length) &&
            isRepresentationSubtype(source.returnType, target.returnType, isSubclass) &&
            isThrowsCompatible(source.throwsType, target.throwsType, isSubclass));
    }
    return false;
}
export function isThrowsCompatible(source, target, isSubclass) {
    if (!source)
        return true;
    if (!target)
        return false;
    if (typeEquals(source, target))
        return true;
    if (isNominal(source) && target.kind === "Trait" && isSubclass) {
        return isSubclass(source.name, target.name);
    }
    return false;
}
export function unwrapOptional(t) {
    return t?.kind === "Optional" ? t.inner : t;
}
/**
 * Finds the narrowest shared type for two expressions, or `undefined` if incompatible.
 */
export function commonType(a, b, isSubclass, commonAncestor) {
    if (typeEquals(a, b))
        return a;
    if (a.kind === "Primitive" && a.name === "Never")
        return b;
    if (b.kind === "Primitive" && b.name === "Never")
        return a;
    if (a.kind === "Primitive" && a.name === "None")
        return optionalOf(b);
    if (b.kind === "Primitive" && b.name === "None")
        return optionalOf(a);
    if (a.kind === "Optional" || b.kind === "Optional") {
        const innerA = a.kind === "Optional" ? a.inner : a;
        const innerB = b.kind === "Optional" ? b.inner : b;
        const merged = commonType(innerA, innerB, isSubclass);
        return merged ? optionalOf(merged) : undefined;
    }
    const num = promoteNumeric(a, b);
    if (num)
        return num;
    if (a.kind === "Vector" && b.kind === "Vector") {
        const elem = promoteNumeric(a.element, b.element);
        return elem ? { kind: "Vector", element: elem } : undefined;
    }
    if (a.kind === "Matrix" && b.kind === "Matrix") {
        const elem = promoteNumeric(a.element, b.element);
        return elem ? { kind: "Matrix", element: elem } : undefined;
    }
    if (isAssignable(a, b, isSubclass))
        return b;
    if (isAssignable(b, a, isSubclass))
        return a;
    if (isNominal(a) && isNominal(b) && commonAncestor) {
        const anc = commonAncestor(a.name, b.name);
        if (anc)
            return { kind: "Trait", name: anc };
    }
    return undefined;
}
