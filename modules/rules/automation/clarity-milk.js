export default class ClarityMilkDSK {
    static status = "stunned"

    static taken(current, qs) {
        const have = Math.max(0, Math.floor(Number(current) || 0))
        const cap = Math.max(0, Math.floor(Number(qs) || 0))
        return Math.min(have, cap)
    }
}
