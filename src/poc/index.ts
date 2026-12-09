/**
 * Browser POC entry.
 *
 * Three experiments share one body-level carrier: the guest survives the board
 * panel unmounting (1), the injected annotator reports a payload back to the
 * host (2), and the element sits inside a body-level surface that the panel
 * cannot tear down (3, the prerequisite for the floating form).
 */
export { createBrowserPoc, type BrowserPoc } from './ui.ts'
