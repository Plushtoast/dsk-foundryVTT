export default class BlackCatDSK {
    static taken(current, qs) {
        const have = Math.max(0, Math.floor(Number(current) || 0))
        if (have <= 0) return 0
        const cost = Math.max(0, Math.round((Number(qs) || 0) / 2))
        return Math.min(have, cost)
    }
}
