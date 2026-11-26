export class Scope {
    parent;
    symbols = new Map();
    pendingFuncs = new Set();
    constructor(parent) {
        this.parent = parent;
    }
    define(name, entry) {
        if (this.symbols.has(name))
            return false;
        this.symbols.set(name, entry);
        return true;
    }
    lookup(name) {
        return this.symbols.get(name) ?? this.parent?.lookup(name);
    }
    hasOwn(name) {
        return this.symbols.has(name);
    }
    addPendingFunc(name) {
        this.pendingFuncs.add(name);
    }
    deletePendingFunc(name) {
        this.pendingFuncs.delete(name);
    }
    hasOwnPendingFunc(name) {
        return this.pendingFuncs.has(name);
    }
    hasPendingFunc(name) {
        return this.pendingFuncs.has(name) || (this.parent?.hasPendingFunc(name) ?? false);
    }
    entries() {
        return this.symbols.entries();
    }
}
