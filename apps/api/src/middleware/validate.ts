import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { z } from "zod";
import { ValidationError } from "@attendiq/shared";

export interface FileValidationOptions {
  required?: boolean;
  message?: string;
}

export interface ValidationSchemas<
  TBody extends z.ZodType = z.ZodType,
  TQuery extends z.ZodType = z.ZodType,
  TParams extends z.ZodType = z.ZodType,
> {
  body?: TBody;
  query?: TQuery;
  params?: TParams;
  file?: FileValidationOptions;
}

export interface ValidatedData<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
> {
  body: TBody;
  query: TQuery;
  params: TParams;
}

export type InferValidated<S extends ValidationSchemas> = {
  body: S["body"] extends z.ZodType ? z.infer<S["body"]> : undefined;
  query: S["query"] extends z.ZodType ? z.infer<S["query"]> : undefined;
  params: S["params"] extends z.ZodType ? z.infer<S["params"]> : undefined;
};

export interface ValidationIssueDetail {
  location: "params" | "query" | "body" | "file";
  path: string;
  message: string;
}

function formatPath(path: PropertyKey[]): string {
  return path.map((segment) => String(segment)).join(".");
}

export function validate<S extends ValidationSchemas>(
  schemas: S
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: ValidationIssueDetail[] = [];
    let parsedParams: unknown;
    let parsedQuery: unknown;
    let parsedBody: unknown;

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params ?? {});
      if (result.success) {
        parsedParams = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: "params",
            path: formatPath(issue.path),
            message: issue.message,
          });
        }
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query ?? {});
      if (result.success) {
        parsedQuery = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: "query",
            path: formatPath(issue.path),
            message: issue.message,
          });
        }
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (result.success) {
        parsedBody = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: "body",
            path: formatPath(issue.path),
            message: issue.message,
          });
        }
      }
    }

    if (schemas.file?.required && !req.file?.buffer) {
      issues.push({
        location: "file",
        path: "file",
        message: schemas.file.message ?? "Missing required file",
      });
    }

    if (issues.length > 0) {
      const message =
        issues.length === 1 ? issues[0].message : "Validation failed";
      throw new ValidationError(message, { issues });
    }

    req.validated = {
      params: parsedParams,
      query: parsedQuery,
      body: parsedBody,
    };

    next();
  };
}

export function getValidated<S extends ValidationSchemas>(
  req: Request,
  _schemas: S
): InferValidated<S> {
  return req.validated as InferValidated<S>;
}
