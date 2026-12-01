import DSKChatAutoCompletion from "../../applications/sidebar/chat_autocompletion.js";
import DSKUtility from "../../helpers/utility-dsk.js";
import ActorPickerDialog from "../../applications/apps/dialogs/actor-picker-dialog.js";
import QueryOrchestrator from "./query-orchestrator.js";

const { duplicate } = foundry.utils;
const { TextEditor } = foundry.applications.ux;
const { renderTemplate } = foundry.applications.handlebars;

const PUBLIC_MESSAGE_MODES = new Set(["public", "ic", "roll", "publicroll"]);
const POST_RESULT = "game.dsk.apps.RequestRoll.postRollRequestResult";

export default class RequestRoll {
    static QUERY_TYPE = "dsk.rollRequest";
    static FLAG_KEY = "rollRequest";
    static TEMPLATE = "systems/dsk/templates/chat/roll/roll-request.hbs";
    static REGEN_TEMPLATE = "systems/dsk/templates/chat/roll/roll-request-regeneration.hbs";
    static DIALOG_TEMPLATE = "systems/dsk/templates/dialog/roll-request-dialog.hbs";

    static register() {
        QueryOrchestrator.registerQuery(this.QUERY_TYPE, {
            flagKey: this.FLAG_KEY,
            renderMessage: this.renderMessage.bind(this),
            handleQuery: this.handleQuery.bind(this),
            handleResult: this.handleResult.bind(this),
        });
    }

    static showRQMessage(target, modifier = 0) {
        return this.requestRoll(target, modifier);
    }

    static async requestRoll(name = "", modifier = 0, category = undefined) {
        await DSKChatAutoCompletion.loadSkills();
        const skill = DSKChatAutoCompletion.skills.find((entry) => entry.name === name);
        const resolvedCategory = category || skill?.type || "skill";
        if (game.user.isGM) {
            return this.openRequestDialog({ name, category: resolvedCategory, modifier });
        }
        return this.rollLocal(resolvedCategory, name, modifier);
    }

    static async openRequestDialog({ category = "skill", name = "", modifier = 0 } = {}) {
        const skillOptions = DSKChatAutoCompletion.skills
            .filter((entry) => ["skill", "attribute", "regeneration"].includes(entry.type))
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((entry) => ({
                value: `${entry.name}|${entry.type}`,
                label: entry.name,
                selected: entry.name === name && entry.type === category,
            }));

        const actorData = ActorPickerDialog.applySourcePreselection(
            ActorPickerDialog.buildActorPickerData().filter((actor) => actor.isPlayerOwned || actor.isActiveCharacter),
            ActorPickerDialog.ACTOR_SOURCES.heroes,
        );

        const header = await renderTemplate(this.DIALOG_TEMPLATE, {
            skills: skillOptions,
            modifier,
            messageMode: game.settings.get("core", "messageMode"),
        });

        ActorPickerDialog.open({
            id: "dsk-roll-request",
            actors: actorData,
            title: "dsk.ROLLREQUEST.dialogTitle",
            header,
            showSourceToggle: true,
            defaultSource: ActorPickerDialog.ACTOR_SOURCES.heroes,
            callback: ({ actorIds, form }) => {
                const skillValue = form.querySelector('[name="skill"]')?.value || "";
                const [selectedName, selectedType] = skillValue.split("|");
                if (!selectedName || !selectedType) return;
                const selectedModifier = Number(form.querySelector('[name="modifier"]')?.value) || 0;
                const messageMode = form.querySelector('[name="messageMode"]:checked')?.value || "public";
                const actors = actorIds.map((id) => game.actors.get(id)).filter(Boolean);
                // Do not return the promise. DialogV2 waits for the button callback before it closes,
                // and createRequest waits on the player queries.
                void this.createRequest({
                    category: selectedType,
                    name: selectedName,
                    modifier: selectedModifier,
                    messageMode,
                    actors,
                }).catch((error) => console.error("Roll request failed", error));
            },
        });
    }

    static async rollLocal(category, name, modifier = 0) {
        const { actor, tokenId } = DSKChatAutoCompletion._getActor();
        if (!actor) return;

        const setupData = await this.executeSetup(actor, { category, name, modifier, tokenId });
        if (!setupData || setupData.error || setupData.skipped) {
            if (setupData?.error) this.notifyMissing(category, name);
            return;
        }
        await actor.basicTest(setupData);
    }

    static notifyMissing(category, name) {
        const categoryKey = category === "attribute" ? "dsk.attributes" : category === "regeneration" ? "dsk.regenerate" : "dsk.skill";
        ui.notifications.error(_loc("dsk.DSKError.notFound", { category: _loc(categoryKey), name }));
    }

    static async executeSetup(actor, { category, name, modifier = 0, messageMode, postFunction, tokenId } = {}) {
        game.user._onUpdateTokenTargets([]);
        const options = { modifier };
        if (messageMode) options.messageMode = messageMode;
        if (postFunction) options.postFunction = postFunction;

        switch (category) {
            case "attribute": {
                const characteristic = Object.keys(game.dsk.config.characteristics).find(
                    (key) => _loc(game.dsk.config.characteristics[key]) === name
                );
                if (!characteristic) return { error: true };
                return actor.setupCharacteristic(characteristic, options, tokenId);
            }
            case "regeneration":
                return actor.setupRegeneration("regenerate", options, tokenId);
            default: {
                const skill = actor.items.find((item) => item.name === name && item.type === "skill");
                if (!skill) return { error: true };
                return actor.setupSkill(skill, options, tokenId);
            }
        }
    }

    static async createRequest({
        category,
        name,
        modifier = 0,
        messageMode = "public",
        actors = [],
        whisper = undefined,
    }) {
        const recipients = await QueryOrchestrator.buildRecipients(actors);
        const state = {
            category,
            name,
            modifier,
            messageMode,
            finalized: false,
            recipients,
        };

        const message = await QueryOrchestrator.createRequest({
            queryType: this.QUERY_TYPE,
            state,
            whisper,
        });
        await this.dispatch(message.id);
        return message;
    }

    static queryPayload(state, { messageId, actorId, byGM = false } = {}) {
        return {
            messageId,
            actorId,
            category: state.category,
            name: state.name,
            modifier: state.modifier,
            messageMode: state.messageMode,
            ...(byGM ? { byGM: true } : {}),
        };
    }

    static async renderMessage(state) {
        const template = state.category === "regeneration" ? this.REGEN_TEMPLATE : this.TEMPLATE;
        return renderTemplate(template, this.getTemplateData(state));
    }

    static actorPortrait(actor) {
        return actor?.img || "icons/svg/mystery-man.svg";
    }

    static isRegenApplied(entry) {
        const rollId = entry.resultDetails?.messageId;
        if (!rollId) return false;
        return !!game.messages.get(rollId)?.getFlag("data", "healApplied");
    }

    static formatRegenRows(details) {
        const rows = [];
        if (Number.isFinite(details?.LeP)) rows.push({ label: _loc("dsk.CHARAbbrev.LeP"), value: details.LeP });
        if (Number.isFinite(details?.AeP)) rows.push({ label: _loc("dsk.CHARAbbrev.AeP"), value: details.AeP });
        return rows;
    }

    static getTemplateData(state) {
        const finalized = state.finalized;
        const modifierLabel = state.modifier > 0 ? `+${state.modifier}` : state.modifier < 0 ? `${state.modifier}` : "";
        const isRegeneration = state.category === "regeneration";
        const skillIcon = this.requestedIcon(state.category, state.name);

        const recipients = (state.recipients || []).map((entry) => {
            const outcome = isRegeneration
                ? { resultRowClass: "", resultTooltip: "", resultSubLabel: "", resultIcon: "", resultIconClass: "" }
                : QueryOrchestrator.outcomeDisplay({ status: entry.status });
            const resultLabel = isRegeneration || outcome.resultIcon
                ? ""
                : this.buildResultLabel(entry, state.category);
            const waiting = !finalized
                && !QueryOrchestrator.TERMINAL_STATES.has(entry.status)
                && !outcome.resultIcon
                && !resultLabel;
            const waitingStyle = waiting ? QueryOrchestrator.statusStyle(entry.status) : null;
            const regenResults = isRegeneration && ["success", "critical"].includes(entry.status)
                ? this.formatRegenRows(entry.resultDetails)
                : [];
            const regenApplied = isRegeneration && entry.status === "success" && this.isRegenApplied(entry);
            const actor = game.actors.get(entry.actorId);
            const canAct = !finalized && !QueryOrchestrator.TERMINAL_STATES.has(entry.status);
            return {
                ...entry,
                actorName: actor?.name || entry.actorId,
                actorImg: this.actorPortrait(actor),
                designatedUserName: game.users.get(entry.designatedUserId)?.name || "",
                resultLabel,
                resultIcon: outcome.resultIcon,
                resultIconClass: outcome.resultIconClass,
                waitingIcon: waitingStyle?.icon || "",
                waitingIconClass: waitingStyle?.colorClass || "",
                waitingTooltip: waitingStyle?.label || "",
                regenResults,
                regenApplied,
                resultRowClass: outcome.resultRowClass,
                resultTooltip: regenApplied ? _loc("dsk.ROLLREQUEST.regenApplied") : outcome.resultTooltip,
                resultSubLabel: outcome.resultSubLabel,
                canRoll: !finalized && entry.status === "pending",
                canSkip: canAct,
                canGMRoll: canAct && !entry.designatedUserId,
                canGMAction: canAct,
            };
        });

        return {
            isGM: game.user.isGM,
            finalized,
            isRegeneration,
            skillName: state.name,
            skillIcon,
            category: state.category,
            modifierLabel,
            recipients,
        };
    }

    static requestedIcon(category, name) {
        if (category !== "skill") return undefined;
        return DSKChatAutoCompletion.skills.find((entry) => entry.type === "skill" && entry.name === name)?.img;
    }

    static buildResultLabel(entry, category) {
        if (QueryOrchestrator.isIconResultStatus(entry.status)) return "";
        const qs = entry.resultDetails?.qualityStep || 0;
        switch (entry.status) {
            case "success":
            case "critical":
                if (category === "regeneration") return "";
                return `${_loc("dsk.CHARAbbrev.QS")} ${qs}`;
            default:
                return "";
        }
    }

    static async dispatch(messageId) {
        const message = game.messages.get(messageId);
        const state = duplicate(message?.getFlag("dsk", this.FLAG_KEY) || {});
        if (!state?.recipients) return;

        await Promise.all(state.recipients.map(async (recipient) => {
            if (!recipient.designatedUserId || recipient.status !== "pending") return;
            await this.dispatchRecipientQuery(messageId, recipient.actorId, recipient.designatedUserId, state);
        }));
    }

    static async dispatchRecipientQuery(messageId, actorId, userId, state) {
        await QueryOrchestrator.dispatchRecipientQuery({
            userId,
            queryType: this.QUERY_TYPE,
            payload: this.queryPayload(state, { messageId, actorId }),
            label: `roll request recipient ${actorId}`,
            onResult: (result) => this.submitResult(messageId, actorId, result),
            onHardError: () => this.submitResult(messageId, actorId, {
                userId,
                status: "error",
            }),
        });
    }

    static async submitResult(messageId, actorId, result) {
        if (!result) return;
        await QueryOrchestrator.handleResult({ messageId, actorId, result });
    }

    static async handleResult({ messageId, actorId, result }) {
        if (!result) return;

        const refresh = await QueryOrchestrator.applyRecipientResult({ messageId, actorId, result });
        if (!QueryOrchestrator.TERMINAL_STATES.has(result.status)) return;

        const state = duplicate(game.messages.get(messageId)?.getFlag("dsk", RequestRoll.FLAG_KEY) || {});
        Hooks.callAll("dsk.rollRequestResult", { messageId, actorId, result, state, refresh });
    }

    static resultMessageMode(entry, state = {}) {
        return entry.resultDetails?.messageMode || state.messageMode || "public";
    }

    static canUserSeeMessageMode(messageMode, { actorId } = {}, user = game.user) {
        if (user?.isGM) return true;

        const mode = messageMode || "public";
        if (PUBLIC_MESSAGE_MODES.has(mode)) return true;
        if (mode === "blind" || mode === "blindroll") return false;
        if (["gm", "gmroll", "self", "selfroll"].includes(mode)) {
            const actor = game.actors.get(actorId);
            return !!actor?.testUserPermission(user, "OWNER");
        }
        return false;
    }

    static canUserSeeResult(entry, state = {}, user = game.user) {
        if (!entry.resultDetails) return false;
        return this.canUserSeeMessageMode(this.resultMessageMode(entry, state), { actorId: entry.actorId }, user);
    }

    static async handleQuery(payload, queryContext = {}) {
        return QueryOrchestrator.runWithClientExpiry(
            () => this.executeRollQuery(payload),
            queryContext,
            {
                onExpire: () => {
                    this.closeOpenRollRequestDialog(payload);
                    QueryOrchestrator.closeOpenTestDialogsForActor(payload.actorId);
                },
            },
        );
    }

    static closeOpenRollRequestDialog(payload = {}) {
        QueryOrchestrator.closeMatchingApplications((app) => {
            const postFunction = app.testData?.extra?.options?.postFunction;
            if (postFunction?.functionName !== POST_RESULT) return false;
            if (payload.messageId && postFunction.requestMessageId !== payload.messageId) return false;
            if (payload.actorId && postFunction.actorId !== payload.actorId) return false;
            return true;
        });
    }

    static async executeRollQuery(payload) {
        const actor = game.actors.get(payload.actorId);
        if (!actor) return { userId: game.user.id, status: "error" };

        try {
            const postFunction = payload.messageId ? {
                functionName: POST_RESULT,
                requestMessageId: payload.messageId,
                actorId: payload.actorId,
                category: payload.category,
                messageMode: payload.messageMode,
                ...(payload.byGM ? { byGM: true } : {}),
            } : undefined;

            const setupData = await this.executeSetup(actor, {
                category: payload.category,
                name: payload.name,
                modifier: payload.modifier,
                messageMode: payload.messageMode,
                postFunction,
            });

            if (!setupData) {
                if (payload.messageId) return null;
                return { userId: game.user.id, status: "cancelled" };
            }
            if (setupData.error) {
                this.notifyMissing(payload.category, payload.name);
                return { userId: game.user.id, status: "error" };
            }
            if (setupData.skipped) return { userId: game.user.id, status: "skipped" };

            const rolled = await actor.basicTest(setupData);
            if (!rolled) {
                if (payload.messageId) return null;
                return { userId: game.user.id, status: "cancelled" };
            }
            return this.buildResultPayload(payload.category, rolled, payload.messageMode);
        } catch (error) {
            console.error("Roll request failed", error);
            if (payload.messageId) return null;
            return { userId: game.user.id, status: "cancelled" };
        }
    }

    static buildResultPayload(category, payload, messageMode = undefined) {
        const result = payload?.result || payload || {};
        const successLevel = result.successLevel || 0;
        const status = category === "regeneration"
            ? "success"
            : successLevel > 1 ? "critical"
                : successLevel < -1 ? "botch"
                    : successLevel > 0 ? "success"
                        : "failure";
        const resultMessageMode = payload?.cardOptions?.messageMode || result.messageMode || messageMode || "public";

        return {
            userId: game.user.id,
            status,
            resultDetails: {
                qualityStep: result.qualityStep || 0,
                successLevel,
                messageId: result.messageId,
                messageMode: resultMessageMode,
                LeP: result.LeP,
                AeP: result.AeP,
            },
        };
    }

    static async postRollRequestResult(postFunction, payload) {
        if (!postFunction?.requestMessageId) return;

        const message = game.messages.get(postFunction.requestMessageId);
        const state = message?.getFlag("dsk", RequestRoll.FLAG_KEY);
        const entry = state?.recipients?.find((recipient) => recipient.actorId === postFunction.actorId);
        if (!message || !entry) {
            QueryOrchestrator.notifyRequestExpired();
            return;
        }

        const result = RequestRoll.buildResultPayload(postFunction.category, payload, postFunction.messageMode);
        if (postFunction.byGM) result.resultDetails = { ...result.resultDetails, byGM: true };

        const isRefresh = QueryOrchestrator.isLinkedRollRefresh(entry, result);
        if (!isRefresh && (state.finalized || QueryOrchestrator.TERMINAL_STATES.has(entry.status))) {
            QueryOrchestrator.notifyRequestExpired();
            return;
        }

        await RequestRoll.submitResult(postFunction.requestMessageId, postFunction.actorId, result);
    }

    static async resendToActor(messageId, actorId) {
        const message = game.messages.get(messageId);
        const state = duplicate(message?.getFlag("dsk", this.FLAG_KEY) || {});
        const actor = game.actors.get(actorId);
        if (!actor) return;

        const { designatedUser, status } = QueryOrchestrator.resolveDesignatedUser(actor);
        await QueryOrchestrator.enqueueMessageUpdate(messageId, async (currentState) => {
            const currentRecipient = currentState.recipients.find((entry) => entry.actorId === actorId);
            if (!currentRecipient || currentState.finalized) return currentState;
            currentRecipient.designatedUserId = designatedUser?.id || null;
            currentRecipient.status = status;
            currentRecipient.resultDetails = null;
            return currentState;
        });

        if (designatedUser) {
            await this.dispatchRecipientQuery(messageId, actorId, designatedUser.id, state);
        }
    }

    static async rollOnBehalf(messageId, actorId) {
        const message = game.messages.get(messageId);
        const state = duplicate(message?.getFlag("dsk", this.FLAG_KEY) || {});
        if (!state?.category) return;

        const result = await this.handleQuery(this.queryPayload(state, { messageId, actorId, byGM: true }));
        if (!result) return;
        await this.submitResult(messageId, actorId, {
            ...result,
            resultDetails: { ...(result.resultDetails || {}), byGM: true },
        });
    }

    static async skipActor(messageId, actorId) {
        if (!game.user.isGM) {
            const actor = game.actors.get(actorId);
            if (!actor?.isOwner) return;
        }

        await QueryOrchestrator.handleResult({
            messageId,
            actorId,
            result: { userId: game.user.id, status: "skipped" },
        });
    }

    static async finalizeRequest(messageId) {
        await QueryOrchestrator.finalizeRequest(messageId);
    }

    static async triggerRollFromCard(messageId, actorId) {
        const message = game.messages.get(messageId);
        const state = duplicate(message?.getFlag("dsk", this.FLAG_KEY) || {});
        if (!state?.category) return;

        const result = await this.handleQuery(this.queryPayload(state, { messageId, actorId }));
        await this.submitResult(messageId, actorId, result);
    }

    static async refreshForRollMessage(rollMessageId) {
        if (!game.user.isGM) {
            game.socket.emit("system.dsk", { type: "rollRequestRefresh", payload: { rollMessageId } });
            return;
        }

        const matches = game.messages.filter((message) => {
            const state = message.getFlag("dsk", this.FLAG_KEY);
            return state?.recipients?.some((entry) => entry.resultDetails?.messageId === rollMessageId);
        });
        await Promise.all(matches.map((message) => QueryOrchestrator.enqueueMessageUpdate(message.id, async (state) => state)));
    }

    static injectSkipButton(row, actorId) {
        const side = row.find(".roll-request-row-side");
        if (!side.length || side.find('.roll-request-action[data-action="skip"]').length) return;

        const label = _loc("dsk.QUERIES.COMMANDS.skip");
        const button = $(`<button type="button" class="roll-request-action icon fas fa-forward" data-action="skip" data-actor-id="${actorId}" data-tooltip="${label}" aria-label="${label}"></button>`);
        const rollButton = side.find('.roll-request-action[data-action="roll"]');
        if (rollButton.length) rollButton.after(button);
        else side.prepend(button);
    }

    static handleRenderMessage(msg, html) {
        const rollRequest = foundry.utils.getProperty(msg.message, "flags.dsk.rollRequest");
        if (!rollRequest) return;

        if (!game.user.isGM) html.find(".roll-request-gm").remove();
        html.find('.roll-request-action[data-action="skip"]').remove();

        html.find(".roll-request-row").each((_, element) => {
            const row = $(element);
            const actorId = row.attr("data-actor-id");
            const entry = rollRequest.recipients?.find((recipient) => recipient.actorId === actorId);
            const actor = game.actors.get(actorId);
            const status = entry?.status || row.attr("data-status");
            const canAct = !rollRequest.finalized && !QueryOrchestrator.TERMINAL_STATES.has(status);
            const isOwner = !!actor?.isOwner;

            if (!game.user.isGM && !isOwner) {
                row.find('.roll-request-action[data-action="roll"]').remove();
            } else if (canAct && isOwner && !game.user.isGM) {
                this.injectSkipButton(row, actorId);
            }

            if (!entry?.resultDetails) return;
            if (this.canUserSeeResult(entry, rollRequest)) {
                this.revealPrivateResult(row, entry, rollRequest.category);
                this.updateRegenAppliedRow(row, entry, rollRequest);
                return;
            }
            this.hidePrivateResult(row, rollRequest.category);
        });
    }

    static hidePrivateResult(row, category) {
        row.removeClass(QueryOrchestrator.allResultRowClasses());
        const hiddenTooltip = _loc("dsk.QUERIES.STATUS.accepted");
        row.attr("data-tooltip", hiddenTooltip).attr("aria-label", hiddenTooltip);

        if (category === "regeneration") {
            row.find(".roll-request-result-stack, .roll-request-result-label").remove();
            let stats = row.find(".roll-request-regen-stats");
            if (!stats.length) {
                stats = $('<div class="roll-request-regen-stats"></div>');
                row.find(".roll-request-row-side").prepend(stats);
            }
            stats.html('<div class="roll-request-regen-stat very-small">?</div>');
            return;
        }
        this.applyHiddenResultLabel(row);
    }

    static applyHiddenResultLabel(row) {
        row.find(".roll-request-result-stack, .roll-request-result-label").remove();
        const label = $('<b class="roll-request-result-label flex0"></b>').text("?");
        row.find(".roll-request-row-side").before(label);
    }

    static revealPrivateResult(row, entry, category) {
        if (category === "regeneration") {
            const regenRows = this.formatRegenRows(entry.resultDetails);
            if (!regenRows.length) return;
            let stats = row.find(".roll-request-regen-stats");
            if (!stats.length) {
                stats = $('<div class="roll-request-regen-stats"></div>');
                row.find(".roll-request-row-side").prepend(stats);
            }
            stats.empty();
            for (const regenRow of regenRows) {
                stats.append($(`<div class="roll-request-regen-stat very-small"><span>${regenRow.label}</span>: ${regenRow.value}</div>`));
            }
            return;
        }
        this.applyStandardResultRowState(row, entry, category);
    }

    static applyStandardResultRowState(row, entry, category) {
        row.removeClass(QueryOrchestrator.allResultRowClasses());
        const outcome = QueryOrchestrator.outcomeDisplay({ status: entry.status });
        if (outcome.resultRowClass) row.addClass(outcome.resultRowClass);

        const resultLabel = this.buildResultLabel(entry, category);
        row.find(".roll-request-result-stack, .roll-request-result-label").remove();

        if (outcome.resultIcon) {
            const label = $(`<span class="roll-request-result-label icon flex0 ${outcome.resultIconClass}"></span>`);
            label.html(`<i class="fas ${outcome.resultIcon}"></i>`);
            row.find(".roll-request-row-side").before(label);
        } else if (resultLabel) {
            const stack = $('<div class="roll-request-result-stack flex0"></div>');
            stack.append($('<b class="roll-request-result-label"></b>').text(resultLabel));
            if (outcome.resultSubLabel) {
                stack.append($('<span class="roll-request-result-sublabel"></span>').text(outcome.resultSubLabel));
            }
            row.find(".roll-request-row-side").before(stack);
        }

        if (outcome.resultTooltip) {
            row.attr("data-tooltip", outcome.resultTooltip).attr("aria-label", outcome.resultTooltip);
        }
    }

    static updateRegenAppliedRow(row, entry, rollRequest) {
        if (rollRequest.category !== "regeneration" || entry.status !== "success") return;
        if (!this.isRegenApplied(entry)) return;
        row.addClass("regen-applied");
        row.attr("data-tooltip", _loc("dsk.ROLLREQUEST.regenApplied"));
        row.attr("aria-label", _loc("dsk.ROLLREQUEST.regenApplied"));
    }

    static chatListeners(html) {
        html.on("click", ".request-roll", (event) => {
            const elem = event.currentTarget.dataset;
            RequestRoll.requestRoll(elem.name, Number(elem.modifier) || 0, elem.type);
        });
        html.on("click", ".informationRequestRoll", (event) => RequestRoll.informationRequestRoll(event));
        html.on("click", ".roll-request-action", async (event) => {
            const button = event.currentTarget;
            const action = button.dataset.action;
            const actorId = button.dataset.actorId;
            const messageId = $(button).closest(".message").attr("data-message-id");
            if (!messageId) return;

            switch (action) {
                case "roll":
                    await this.triggerRollFromCard(messageId, actorId);
                    break;
                case "skip":
                    await this.skipActor(messageId, actorId);
                    break;
                case "rollOnBehalf":
                    if (!game.user.isGM) return;
                    await this.rollOnBehalf(messageId, actorId);
                    break;
                case "finalize":
                    if (!game.user.isGM) return;
                    await this.finalizeRequest(messageId);
                    break;
            }
        });

        if (game.user.isGM) {
            QueryOrchestrator.attachRowEllipsisMenu(html, ".roll-request-menu", ".roll-request-row[data-actor-id]", (messageId, actorId, status) => {
                if (QueryOrchestrator.TERMINAL_STATES.has(status)) return [];
                return [
                    { label: _loc("dsk.QUERIES.COMMANDS.resend"), icon: '<i class="fas fa-rotate-right"></i>', onClick: () => this.resendToActor(messageId, actorId) },
                    { label: _loc("dsk.QUERIES.COMMANDS.rollOnBehalf"), icon: '<i class="fas fa-dice"></i>', onClick: () => this.rollOnBehalf(messageId, actorId) },
                    { label: _loc("dsk.QUERIES.COMMANDS.skip"), icon: '<i class="fas fa-forward"></i>', onClick: () => this.skipActor(messageId, actorId) },
                ];
            });
        }
    }

    static getInformationSections(item, qualityStep = 0, successLevel = 0) {
        const sections = [];
        for (let i = 1; i <= qualityStep; i++) {
            const qs = `qs${i}`;
            if (item.system[qs]) sections.push(item.system[qs]);
        }

        if (successLevel > 1 && item.system.crit) sections.push(item.system.crit);
        else if (successLevel < -1 && item.system.botch) sections.push(item.system.botch);
        else if (!qualityStep && item.system.fail) sections.push(item.system.fail);

        return sections;
    }

    static async updateInformationRoll(postFunction, result, source) {
        const item = await fromUuid(postFunction.uuid);
        if (!item) return;

        const sections = RequestRoll.getInformationSections(item, result.result.qualityStep || 0, result.result.successLevel || 0);
        if (!sections.length) return;

        const enrichedSections = await Promise.all(sections.map((section) => TextEditor.enrichHTML(section, {})));
        const msg = [`<p><b>${item.name}</b></p>`, ...enrichedSections.map((section) => `<div class="information-section">${section}</div>`)];
        const chatData = DSKUtility.chatDataSetup(msg.join(""));
        if (postFunction.recipients.length) chatData.whisper = postFunction.recipients;
        ChatMessage.create(chatData);
    }

    static async informationRequestRoll(ev) {
        const modifier = ev.currentTarget.dataset.mod;
        const uuid = ev.currentTarget.dataset.uuid;
        const { actor, tokenId } = DSKChatAutoCompletion._getActor();
        if (!actor) return;

        const recipientsTarget = game.settings.get("dsk", "informationDistribution");
        let recipients = [];
        if (recipientsTarget == 1) {
            recipients = game.users.filter((user) => user.isGM).map((user) => user.id);
            recipients.push(game.user.id);
        } else if (recipientsTarget == 2) {
            recipients = game.users.filter((user) => user.isGM).map((user) => user.id);
        }
        const optns = { modifier, postFunction: { functionName: "game.dsk.apps.RequestRoll.updateInformationRoll", uuid, recipients } };
        const skill = actor.items.find((item) => item.name == ev.currentTarget.dataset.skill && item.type == "skill");
        actor.setupSkill(skill, optns, tokenId).then(async (setupData) => {
            if (!setupData?.testData) return;
            setupData.testData.opposable = false;
            const res = await actor.basicTest(setupData);
            RequestRoll.updateInformationRoll(optns.postFunction, res);
        });
    }
}
