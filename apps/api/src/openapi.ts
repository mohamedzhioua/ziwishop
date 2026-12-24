import type { INestApplication } from "@nestjs/common";
import {
  DocumentBuilder,
  getSchemaPath,
  SwaggerModule,
  type OpenAPIObject,
} from "@nestjs/swagger";
import { PROBLEM_CONTENT_TYPE, ProblemDetails } from "./problem-details.js";
import { version } from "./version.js";

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const base = new DocumentBuilder()
    .setTitle("ZiwiShop API")
    .setVersion(version)
    .addGlobalResponse({
      status: "default",
      description: "Any error.",
      content: {
        [PROBLEM_CONTENT_TYPE]: {
          schema: { $ref: getSchemaPath(ProblemDetails) },
        },
      },
    })
    .build();

  return SwaggerModule.createDocument(app, base, {
    extraModels: [ProblemDetails],
    // `HealthController.live` becomes `Health_live`, and `healthLive()` in the API client.
    operationIdFactory: (controller, method) =>
      `${controller.replace(/Controller$/, "")}_${method}`,
  });
}
