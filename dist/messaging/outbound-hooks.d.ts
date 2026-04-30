/**
 * Run message_sending hook before sending.
 * Returns the (possibly modified) text content plus a cancelled flag.
 * Hook errors are caught and logged — sending proceeds regardless.
 */
export declare function applyWeixinMessageSendingHook(params: {
    to: string;
    text: string;
    accountId?: string;
    mediaUrl?: string;
}): Promise<{
    cancelled: boolean;
    text: string;
}>;
/**
 * Fire message_sent hook (fire-and-forget) after a send attempt.
 */
export declare function emitWeixinMessageSent(params: {
    to: string;
    content: string;
    success: boolean;
    error?: string;
    accountId?: string;
}): void;
//# sourceMappingURL=outbound-hooks.d.ts.map