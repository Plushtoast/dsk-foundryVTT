export default class RaisedDeadDSK {
    static limit(qs) {
        return Math.max(0, Math.floor(Number(qs) || 0)) * 2
    }

    static defeated(actor) {
        return [...(actor?.effects || [])].some(effect => {
            const statuses = effect?.statuses
            if (!statuses) return false
            if (typeof statuses.has === "function") return statuses.has("dead")
            return [...statuses].includes("dead")
        })
    }
}
