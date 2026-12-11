// Browser globals TypeScript's DOM lib does not describe yet. No top-level import here,
// so these declarations merge into the global scope.

// User-Agent Client Hints, read by the command palette to label the shortcut.
interface Navigator {
  readonly userAgentData?: { readonly platform: string };
}
