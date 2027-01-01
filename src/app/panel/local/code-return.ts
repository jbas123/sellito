// After changing the code ("¿Te lo olvidaste?"), the owner goes back to
// the window that asked for it ("?volver=..."). Any other address is
// ignored.
const ID = "[0-9a-f-]{36}";
const WINDOWS = new RegExp(`^/panel/(clientes/${ID}/(ajustar|canje/${ID})|local/empleados/(nuevo|${ID}/(pin|prender)))$`);

export const codeReturn = (path: unknown): string =>
  typeof path === "string" && WINDOWS.test(path) ? path : "/panel/local";
