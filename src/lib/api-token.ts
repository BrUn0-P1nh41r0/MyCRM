import { createHash, randomBytes } from "node:crypto";

export const newToken = () => `mcrm_${randomBytes(32).toString("base64url")}`;
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// A token works for a year from the day it was created; after that the owner makes a new one in Settings.
export const tokenExpiry = (createdAt: string) => new Date(Date.parse(createdAt) + 365 * 24 * 60 * 60 * 1000);
