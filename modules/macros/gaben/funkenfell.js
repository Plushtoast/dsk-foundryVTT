import GabeDSK from "../framework/gabe.js"
import SparkPeltDSK from "../../rules/automation/spark-pelt.js"

const keys = {
    id: "funkenfell",
    name: "Funkenfell",
    own: SparkPeltDSK.own,
    rolle: "Aufgeladen"
}

const errors = {
    notCreated: "Funkenfell konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        extra: quality => ({ [SparkPeltDSK.flag]: quality })
    })
}
