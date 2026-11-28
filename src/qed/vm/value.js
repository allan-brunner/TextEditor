export const V = {
    int: (value) => ({ kind: "Int", value: Math.trunc(value) }),
    bigint: (value) => ({ kind: "BigInt", value }),
    float: (value) => ({ kind: "Float", value: Math.fround(value) }),
    double: (value) => ({ kind: "Double", value }),
    complex: (re, im) => ({ kind: "Complex", re, im }),
    bool: (value) => ({ kind: "Boolean", value }),
    str: (value) => ({ kind: "String", value }),
    none: { kind: "None" },
    void: { kind: "Void" },
};
