import type { ZodType } from "zod";
import { firstIssue } from "@side-bits/santa-shared";
import { HttpError } from "./http-error.ts";

/** Parse a request body or throw a 400 with a readable message. */
export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new HttpError(400, firstIssue(result.error));
  return result.data;
}
