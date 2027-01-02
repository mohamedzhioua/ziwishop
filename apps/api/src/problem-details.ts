import { STATUS_CODES, type ServerResponse } from 'node:http'
import type { Socket } from 'node:net'
import {
  BadRequestException,
  Catch,
  ConflictException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common'
import { HttpAdapterHost } from '@nestjs/core'
import { ApiProperty } from '@nestjs/swagger'
import { SqlQueryError } from '@prisma/orm-family-sql/errors'
import { isStructuredError } from '@prisma/orm-postgres/runtime'

export const PROBLEM_CONTENT_TYPE = 'application/problem+json'

/**
 * Why a value is wrong. A closed list, so that a front without words for one of them fails its type check. A schema gives
 * its code as the text of its error: `z.int({ error: 'not-a-whole-number' satisfies FieldCode })`.
 */
export const FIELD_CODES = [
  'missing',
  'unknown',
  'not-a-whole-number',
  'too-small',
  'too-large',
  'too-long',
  'taken',
  'not-100-percent',
  'changed',
  'not-a-picture',
  'not-utf-8',
  'not-enough',
  'promised',
  'differs',
  'not-valid',
] as const
export type FieldCode = (typeof FIELD_CODES)[number]

/**
 * Why nobody can buy in a country. `no-delivery`: nobody has said yet what a delivery and a return cost there. `no-way-to-pay`:
 * it has none yet.
 */
export const CHECKOUT_BLOCKS = ['no-delivery', 'no-way-to-pay'] as const
export type CheckoutBlock = (typeof CHECKOUT_BLOCKS)[number]

export class WrongField {
  @ApiProperty({
    type: String,
    example: 'language',
    description:
      'The name of a parameter, or the JSON Pointer to a value in the body, such as `/colours/0/variants/3/code`.',
  })
  field!: string

  @ApiProperty({ enum: FIELD_CODES, enumName: 'FieldCode' })
  code!: FieldCode
}

/** The body of every error answer (RFC 9457). */
export class ProblemDetails {
  @ApiProperty({ type: String, example: 'about:blank' })
  type!: string

  @ApiProperty({ type: String, example: 'Not Found' })
  title!: string

  @ApiProperty({ type: 'integer', example: 404 })
  status!: number

  @ApiProperty({ type: String, example: 'Cannot GET /api/unknown' })
  detail!: string

  @ApiProperty({
    type: [WrongField],
    required: false,
    description: 'Only with `/problems/wrong-value` and `/problems/refused`: each wrong value.',
  })
  fields?: WrongField[]

  @ApiProperty({
    type: String,
    format: 'date-time',
    required: false,
    description:
      'With `/problems/checkout-over`: from this moment on the checkout can be opened again. With `/problems/too-many-tries`: ' +
      'from this moment on the same number can be tried again.',
  })
  until?: string

  @ApiProperty({
    enum: CHECKOUT_BLOCKS,
    enumName: 'CheckoutBlock',
    isArray: true,
    required: false,
    description: 'Only with `/problems/no-checkout`: why nobody can buy in this country.',
  })
  why?: readonly CheckoutBlock[]

  @ApiProperty({
    type: String,
    example: 'K7MP-3XQ9',
    required: false,
    description:
      'Only with `/problems/already-ordered`: the number of the order that was made of this bag before. It is as it was made.',
  })
  number?: string
}

const inWords = (fields: WrongField[]) => fields.map(({ field, code }) => `${field}: ${code}`).join(', ')

/** A 400 that names every wrong value. */
export class WrongValueException extends BadRequestException {
  constructor(readonly fields: WrongField[]) {
    super(inWords(fields))
  }
}

/** A rule of a service says no to values that are well formed, such as a name that is taken. It leaves as a 409. */
export class Refusal extends Error {
  constructor(readonly fields: WrongField[]) {
    super(inWords(fields))
  }
}

/** The same thing is being saved elsewhere, for longer than a save waits. Nothing of this save was kept. */
export class BeingSaved extends ServiceUnavailableException {
  constructor() {
    super('This is being saved elsewhere.')
  }
}

/** The address of a request names no shop that is there. It says nothing of those that are. */
export class NoShop extends NotFoundException {
  constructor() {
    super('There is no shop at this address.')
  }
}

/** The time of this checkout is over, and until then others have their turn. Nothing was promised. */
export class CheckoutOver extends ConflictException {
  constructor(readonly until: Date) {
    super(`The time of this checkout is over. It can be opened again at ${until.toISOString()}.`)
  }
}

/** Nobody can buy in this country yet, whatever is in the bag. Nothing was promised, and nothing was written. */
export class NoCheckout extends ConflictException {
  constructor(readonly why: readonly CheckoutBlock[]) {
    super(`Nobody can buy in this country yet: ${why.join(', ')}.`)
  }
}

/**
 * This bag was bought before, and now the same key came with another contact or address. The order is there, with what the first
 * press sent. It says nothing of what that was.
 */
export class AlreadyOrdered extends ConflictException {
  constructor(readonly number: string) {
    super(`This bag was ordered before, as ${number}. Another contact or address changes nothing of it.`)
  }
}

/** No e-mail can go to the buyer of this order: it is from before addresses were kept, or its address was erased. */
export class NoAddress extends ConflictException {
  constructor() {
    super('This order has no e-mail address.')
  }
}

/** Somebody tried a wrong pair of number and e-mail address too often. It says nothing of either. */
export class TooManyTries extends HttpException {
  constructor(readonly until: Date) {
    super('Too many wrong tries for this number.', HttpStatus.TOO_MANY_REQUESTS)
  }
}

/** The one place that decides what a caller may read: the message of a 5xx stays inside. */
function toProblem(status: number, message: string): ProblemDetails {
  return {
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
    status,
    detail: status < 500 ? message : 'The server could not answer this request.',
  }
}

/** What a caller reads when `error` was thrown. */
function problemOf(error: unknown): ProblemDetails {
  if (error instanceof Refusal) {
    return { ...toProblem(409, error.message), type: '/problems/refused', fields: error.fields }
  }
  if (error instanceof WrongValueException) {
    return { ...toProblem(400, error.message), type: '/problems/wrong-value', fields: error.fields }
  }
  if (error instanceof NoShop) return { ...toProblem(404, error.message), type: '/problems/no-shop' }
  if (error instanceof BeingSaved) return { ...toProblem(503, ''), type: '/problems/being-saved' }
  if (error instanceof CheckoutOver) {
    return { ...toProblem(409, error.message), type: '/problems/checkout-over', until: error.until.toISOString() }
  }
  if (error instanceof NoCheckout) {
    return { ...toProblem(409, error.message), type: '/problems/no-checkout', why: error.why }
  }
  if (error instanceof AlreadyOrdered) {
    return { ...toProblem(409, error.message), type: '/problems/already-ordered', number: error.number }
  }
  if (error instanceof NoAddress) return { ...toProblem(409, error.message), type: '/problems/no-address' }
  if (error instanceof TooManyTries) {
    return { ...toProblem(429, error.message), type: '/problems/too-many-tries', until: error.until.toISOString() }
  }
  return error instanceof HttpException ? toProblem(error.getStatus(), error.message) : toProblem(500, '')
}

/** What we use of a question of Fastify: the pattern of its route has no value that somebody typed. */
interface Question {
  method: string
  routeOptions: { url?: string }
  params: { shop?: string }
}

/** The route, with the shop in its place: a question to none that is there never comes as far as an error of ours. */
const routeOf = ({ method, routeOptions: { url = '' }, params: { shop } }: Question) =>
  `${method} ${shop === undefined ? url : url.replace(':shop', shop)}`

/**
 * The classes of errors whose message names a rule, a table or a database, and never a value (tried on 2026-12-30). The
 * others can repeat one: `invalid input syntax for type uuid: "..."`.
 */
const NAMES_NO_VALUE = ['23', '28', '3D', '53']

/**
 * What the log may hold of an error. PostgreSQL can repeat a whole row in one of its own, and in it the id of a bag, which is
 * the key of a purchase. That row is its `detail`, which is never written. So of such an error only its code, the names of the
 * rule, the table and the column, its message when that repeats no value, the route, and the places in the code. An error of
 * Prisma can repeat the value that it could not read or write, so of that one only its code, the route and the places.
 */
function forTheLog(error: unknown, question: Question): [message: unknown, places?: string] {
  const route = routeOf(question)
  const refused = refusalOfDatabase(error)
  if (!refused) {
    if (!isStructuredError(error)) return [error, `at ${route}`]
    // Its own places can end inside Prisma. Those of its cause then lead to our code.
    const places = [error, error.cause].flatMap(placesOf).join('\n')
    return [`Prisma failed at ${route}: ${error.code}`, places]
  }
  const { sqlState = '', constraint, table, column } = refused
  const message = NAMES_NO_VALUE.includes(sqlState.slice(0, 2)) && refused.message
  const facts = [sqlState, constraint, table, column, message].filter(Boolean).join(', ')
  return [`PostgreSQL refused a statement at ${route}: ${facts}`, placesOf(refused).join('\n')]
}

/**
 * What may be kept of an error in the work that nobody waits for: its code, or the name of its class when it has none, or
 * `unknown` when it is no error at all, and the places in the code. Its message can repeat what somebody typed, such as an
 * address that a mail server refused.
 */
export function withoutWords(error: unknown): { code: string; places: string } {
  const thrown = refusalOfDatabase(error) ?? error
  const known = SqlQueryError.is(thrown) ? thrown.sqlState : (thrown as { code?: unknown } | null)?.code
  const code = typeof known === 'string' && /^[A-Z0-9_.]+$/.test(known) ? known : nameOf(error)
  const cause = error instanceof Error ? error.cause : undefined
  return { code, places: [error, cause].flatMap(placesOf).join('\n') }
}

/** pg-boss tells of some errors with a plain object. */
const nameOf = (error: unknown) => (error instanceof Error ? error.constructor.name : 'unknown')

/** The places in the code where it was thrown, without its message. */
const placesOf = (error: unknown) =>
  error instanceof Error ? (error.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line)) : []

/** When it refuses a transaction only at its end, Prisma puts that error inside one of its own. */
function refusalOfDatabase(error: unknown): SqlQueryError | undefined {
  if (SqlQueryError.is(error)) return error
  return error instanceof Error ? refusalOfDatabase(error.cause) : undefined
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name)

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const problem = problemOf(exception)
    const http = host.switchToHttp()
    if (problem.status >= 500) this.logger.error(...forTheLog(exception, http.getRequest<Question>()))

    const { httpAdapter } = this.adapterHost
    const response: unknown = http.getResponse()
    httpAdapter.setHeader(response, 'Content-Type', PROBLEM_CONTENT_TYPE)
    httpAdapter.reply(response, problem, problem.status)
  }
}

/** Answers a URL that Fastify's router refuses (such as `/%zz`). No Nest filter sees it. */
export function answerRefusedUrl(
  error: Error & { statusCode?: number },
  _request: unknown,
  reply: { raw: ServerResponse },
): void {
  const problem = toProblem(error.statusCode ?? 500, error.message)
  const body = JSON.stringify(problem)
  reply.raw
    .writeHead(problem.status, {
      'Content-Type': PROBLEM_CONTENT_TYPE,
      'Content-Length': Buffer.byteLength(body),
    })
    .end(body)
}

/**
 * Answers a request that Node could not read as HTTP. It never reaches a route or a filter, so
 * Fastify's own handler would answer it in another shape.
 */
export function answerUnreadableRequest(error: NodeJS.ErrnoException, socket: Socket): void {
  if (error.code === 'ECONNRESET' || socket.destroyed) return

  let status = 400
  if (error.code === 'ERR_HTTP_REQUEST_TIMEOUT') status = 408
  if (error.code === 'HPE_HEADER_OVERFLOW') status = 431

  if (socket.writable) {
    const problem = toProblem(status, 'The request could not be read.')
    const body = JSON.stringify(problem)
    socket.write(
      `HTTP/1.1 ${status} ${problem.title}\r\n` +
        `Content-Type: ${PROBLEM_CONTENT_TYPE}\r\n` +
        `Content-Length: ${Buffer.byteLength(body)}\r\n` +
        `Connection: close\r\n\r\n${body}`,
    )
  }
  socket.destroy(error)
}
