export class Scope {
    parent;
    symbols = new Map();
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
    lookupOwn(name) {
        return this.symbols.get(name);
    }
    lookupWithOwner(name) {
        const own = this.symbols.get(name);
        if (own)
            return { entry: own, owner: this };
        return this.parent?.lookupWithOwner(name);
    }
    hasOwn(name) {
        return this.symbols.has(name);
    }
    entries() {
        return this.symbols.entries();
    }
}
