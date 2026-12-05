/**
 * dsh-dispatch-board — host half.
 *
 * The board is a browser surface: the client half owns the panel, the dispatch
 * loop, and its local ledger. The host half exists so the package has a valid
 * Loader entry, which is also what makes the client row composable.
 */
export function apply() {}

export const name = 'dispatch-board'
