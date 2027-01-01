// Shared by the page of the form, its script and the worker.

/** Why a report was not sent, as the visitor can understand it. */
export type ReportFailure = "unsent" | "busy" | "robot";

export const MAX_MESSAGE_LENGTH = 2000;

/** Written on the Turnstile widget: a token made for another use is refused. */
export const TURNSTILE_ACTION = "report";
