// Simple seeded random number generator for deterministic terrain
export class SeededRandom {
    constructor(seed) {
        this.seed = seed;
    }
    
    next() {
        this.seed = (this.seed * 9301 + 49297) % 233280;
        return this.seed / 233280;
    }
    
    range(min, max) {
        return min + this.next() * (max - min);
    }
}

// Simple 1D noise for terrain height variation
export function simpleNoise(x, seed) {
    const r = new SeededRandom(Math.floor(x * 0.01) + seed);
    return r.next();
}