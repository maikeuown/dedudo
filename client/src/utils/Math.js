export function seededRandom(...seeds) {
    let seed = seeds.reduce((acc, val) => acc + val, 0);
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
}

export function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

export function lerp(start, end, amount) {
    return start + (end - start) * amount;
}

export function distance(x1, y1, x2, y2) {
    const dx = x1 - x2;
    const dy = y1 - y2;
    return Math.sqrt(dx * dx + dy * dy);
}   