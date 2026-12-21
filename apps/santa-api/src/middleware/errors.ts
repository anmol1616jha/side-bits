import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../utils/http-error.ts";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: "No such endpoint." });
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const status = (error as { status?: number; type?: string }).status;
  if (status === 413) {
    res.status(413).json({ error: "That upload is too large." });
    return;
  }
  if (status === 400) {
    res.status(400).json({ error: "The request couldn't be read." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong at the North Pole. Please try again." });
}
