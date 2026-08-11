import "server-only";

import { randomBytes } from "node:crypto";

export function generateSecurePublicReportToken() {
  return randomBytes(32).toString("base64url");
}
