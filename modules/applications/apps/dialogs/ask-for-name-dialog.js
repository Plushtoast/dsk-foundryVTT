export class AskForNameDialog {
    static async getDialog(tokenObject, setting){
        await foundry.applications.api.DialogV2.wait({
            window: { title: "dsk.SETTINGS.obfuscateTokenNames" },
            content: `<label for="name">${_loc('dsk.SETTINGS.rename')}</label> <input dtype="string" name="name" type="text" value="${tokenObject.actor.name}"/>`,
            buttons: [
                {
                    action: "yes",
                    icon: "fa fa-check",
                    label: "dsk.yes",
                    default: true,
                    callback: async (event, button, dialog) => {
                        const html = $(button.form);
                        const tokenId = tokenObject.id || tokenObject._id
                        let name = html.find('[name="name"]').val()
                        if(setting == 2){
                            let sameActorTokens = canvas.scene.tokens.filter((x) => x.name === name);
                            if (sameActorTokens.length > 0) {
                                name = `${name.replace(/ \d{1,}$/)} ${sameActorTokens.length + 1}`
                            }
                        }
                        const token = canvas.scene.tokens.get(tokenId)
                        await token.update({ name })
                    }
                },
                {
                    action: "unknown",
                    icon: "fa fa-question",
                    label: "dsk.unknown",
                    callback: async (event, button, dialog) => {
                        const tokenId = tokenObject.id || tokenObject._id
                        const token = canvas.scene.tokens.get(tokenId)
                        await token.update({ name: _loc("dsk.unknown") })
                    }
                },
                {
                    action: "cancel",
                    icon: "fas fa-times",
                    label: "dsk.cancel"
                }
            ]
        });
    }
}
