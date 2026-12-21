import { isValidObjectId } from "mongoose";
import { notFound } from "./http-error.ts";

/** Route ids come from the URL; a malformed one is just "not found". */
export function requireId(value: unknown): string {
  if (typeof value !== "string" || !isValidObjectId(value)) throw notFound();
  return value;
}
