import { RuntimeError, asNumber, isNumVal } from "./ops.js";
import { V } from "./value.js";
const native = (name, fn) => ({
    kind: "NativeFunc",
    name,
    fn,
});
function numArg(v, loc) {
    if (!v || !isNumVal(v)) {
        throw new RuntimeError("Expected numeric argument.", loc, "ValueError");
    }
    return asNumber(v);
}
function extractNumberArray(v, name, loc) {
    if (!v)
        throw new RuntimeError(`Missing '${name}' argument.`, loc, "ValueError");
    const items = v.kind === "List" ? v.elements : v.kind === "Vector" ? v.data : undefined;
    if (!items) {
        throw new RuntimeError(`'${name}' must be a List or Vector, got '${v.kind}'.`, loc, "ValueError");
    }
    return items.map((el) => {
        if (!isNumVal(el)) {
            throw new RuntimeError(`'${name}' elements must be numeric, got '${el.kind}'.`, loc, "ValueError");
        }
        return asNumber(el);
    });
}
function sampleRealFunc(fnVal, xMin, xMax, invoke, loc, samples = 400) {
    if (!invoke)
        throw new RuntimeError("VM callback invocation unavailable.", loc, "Fatal");
    if (xMin >= xMax) {
        throw new RuntimeError(`Plot domain requires xMin < xMax, got [${xMin}, ${xMax}].`, loc, "MathError");
    }
    const pts = [];
    const step = (xMax - xMin) / samples;
    for (let i = 0; i <= samples; i++) {
        const x = xMin + i * step;
        try {
            const res = invoke(fnVal, [V.double(x)], loc);
            if (!isNumVal(res)) {
                throw new RuntimeError(`Plot function must return a number, got '${res.kind}'.`, loc, "ValueError");
            }
            const y = asNumber(res);
            pts.push(Number.isFinite(y) ? [x, y] : null);
        }
        catch (err) {
            // Skip domain singularities (e.g. 1/0, sqrt(-1)), but never swallow Fatal guards
            if (err instanceof RuntimeError && err.errorKind === "MathError") {
                pts.push(null);
            }
            else {
                throw err;
            }
        }
    }
    return pts;
}
function sampleComplexFunc(fnVal, tMin, tMax, invoke, loc, samples = 400) {
    if (!invoke)
        throw new RuntimeError("VM callback invocation unavailable.", loc, "Fatal");
    if (tMin >= tMax) {
        throw new RuntimeError(`Plot domain requires tMin < tMax, got [${tMin}, ${tMax}].`, loc, "MathError");
    }
    const pts = [];
    const step = (tMax - tMin) / samples;
    for (let i = 0; i <= samples; i++) {
        const t = tMin + i * step;
        try {
            const res = invoke(fnVal, [V.double(t)], loc);
            const re = res.kind === "Complex" ? res.re : isNumVal(res) ? asNumber(res) : NaN;
            const im = res.kind === "Complex" ? res.im : 0;
            pts.push(Number.isFinite(re) && Number.isFinite(im) ? [re, im] : null);
        }
        catch (err) {
            if (err instanceof RuntimeError && err.errorKind === "MathError") {
                pts.push(null);
            }
            else {
                throw err;
            }
        }
    }
    return pts;
}
export function loadPlotModule(globals, invoke, onPlot) {
    const emit = (cmd) => {
        onPlot?.(cmd);
    };
    globals.set("plot", native("plot", (args, callLoc) => {
        const xMin = numArg(args[1], callLoc);
        const xMax = numArg(args[2], callLoc);
        const points = sampleRealFunc(args[0], xMin, xMax, invoke, callLoc);
        emit({ action: "add", series: { kind: "curve", points } });
        return V.void;
    }));
    globals.set("plotFunc", native("plotFunc", (args, callLoc) => {
        const points = sampleRealFunc(args[0], -10, 10, invoke, callLoc);
        emit({ action: "add", series: { kind: "curve", points } });
        return V.void;
    }));
    globals.set("plotComplex", native("plotComplex", (args, callLoc) => {
        const tMin = numArg(args[1], callLoc);
        const tMax = numArg(args[2], callLoc);
        const points = sampleComplexFunc(args[0], tMin, tMax, invoke, callLoc);
        emit({ action: "add", series: { kind: "curve", points } });
        return V.void;
    }));
    const makePointPlot = (kind) => native(kind, (args, callLoc) => {
        const xs = extractNumberArray(args[0], "xs", callLoc);
        const ys = extractNumberArray(args[1], "ys", callLoc);
        if (xs.length !== ys.length) {
            throw new RuntimeError(`'${kind}' requires equal-length xs and ys (${xs.length} vs ${ys.length}).`, callLoc, "ValueError");
        }
        const points = [];
        for (let i = 0; i < xs.length; i++) {
            if (Number.isFinite(xs[i]) && Number.isFinite(ys[i])) {
                points.push([xs[i], ys[i]]);
            }
        }
        emit({ action: "add", series: { kind, points } });
        return V.void;
    });
    globals.set("scatter", makePointPlot("scatter"));
    globals.set("plotLine", makePointPlot("line"));
    globals.set("clearPlot", native("clearPlot", () => {
        emit({ action: "clear" });
        return V.void;
    }));
}
