import { STATUS_CODES, type ServerResponse } from "node:http";
import type { Socket } from "node:net";
import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { ApiProperty } from "@nestjs/swagger";

export const PROBLEM_CONTENT_TYPE = "application/problem+json";

/** The body of every error answer (RFC 9457). */
export class ProblemDetails {
  @ApiProperty({ type: String, example: "about:blank" })
  type!: string;

  @ApiProperty({ type: String, example: "Not Found" })
  title!: string;

  @ApiProperty({ type: "integer", example: 404 })
  status!: number;

  @ApiProperty({ type: String, example: "Cannot GET /api/unknown" })
  detail!: string;
}

/** The one place that decides what a caller may read: the message of a 5xx stays inside. */
function toProblem(status: number, message: string): ProblemDetails {
  return {
    type: "about:blank",
    title: STATUS_CODES[status] ?? "Error",
    status,
    detail:
      status < 500 ? message : "The server could not answer this request.",
  };
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const problem =
      exception instanceof HttpException
        ? toProblem(exception.getStatus(), exception.message)
        : toProblem(500, "");
    if (problem.status >= 500) this.logger.error(exception);

    const { httpAdapter } = this.adapterHost;
    const response: unknown = host.switchToHttp().getResponse();
    httpAdapter.setHeader(response, "Content-Type", PROBLEM_CONTENT_TYPE);
    httpAdapter.reply(response, problem, problem.status);
  }
}

/** Answers a URL that Fastify's router refuses (such as `/%zz`). No Nest filter sees it. */
export function answerRefusedUrl(
  error: Error & { statusCode?: number },
  _request: unknown,
  reply: { raw: ServerResponse },
): void {
  const problem = toProblem(error.statusCode ?? 500, error.message);
  const body = JSON.stringify(problem);
  reply.raw
    .writeHead(problem.status, {
      "Content-Type": PROBLEM_CONTENT_TYPE,
      "Content-Length": Buffer.byteLength(body),
    })
    .end(body);
}

/**
 * Answers a request that Node could not read as HTTP. It never reaches a route or a filter, so
 * Fastify's own handler would answer it in another shape.
 */
export function answerUnreadableRequest(
  error: NodeJS.ErrnoException,
  socket: Socket,
): void {
  if (error.code === "ECONNRESET" || socket.destroyed) return;

  let status = 400;
  if (error.code === "ERR_HTTP_REQUEST_TIMEOUT") status = 408;
  if (error.code === "HPE_HEADER_OVERFLOW") status = 431;

  if (socket.writable) {
    const problem = toProblem(status, "The request could not be read.");
    const body = JSON.stringify(problem);
    socket.write(
      `HTTP/1.1 ${status} ${problem.title}\r\n` +
        `Content-Type: ${PROBLEM_CONTENT_TYPE}\r\n` +
        `Content-Length: ${Buffer.byteLength(body)}\r\n` +
        `Connection: close\r\n\r\n${body}`,
    );
  }
  socket.destroy(error);
}
