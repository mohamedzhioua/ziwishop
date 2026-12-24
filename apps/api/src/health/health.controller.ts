import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiProperty } from "@nestjs/swagger";
import { version } from "../version.js";

export class HealthLive {
  @ApiProperty({ type: String, enum: ["ok"] })
  status!: "ok";

  @ApiProperty({ type: String, description: "The version of the API package." })
  version!: string;
}

@Controller("health")
export class HealthController {
  @Get("live")
  @ApiOkResponse({ type: HealthLive, description: "The API is running." })
  live(): HealthLive {
    return { status: "ok", version };
  }
}
