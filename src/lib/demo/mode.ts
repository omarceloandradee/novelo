export function isDemoModeEnabled() {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

export function isReadOnlyDemoUser(isAnonymous: boolean) {
  return isDemoModeEnabled() && isAnonymous;
}
