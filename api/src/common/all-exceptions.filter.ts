import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client.js";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: any = "Internal server error";

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      message = exception.getResponse();
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === "P2002") {
        status = 409;
        message = "Duplicate value";
      }
      if (exception.code === "P2003") {
        status = 409;
        message = "Record is in use";
      }
      if (exception.code === "P2025") {
        status = 404;
        message = "Record not found";
      }
    }

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      this.logger.error(`${exception.code} ${JSON.stringify(exception.meta)} ${exception.message}`);
    }

    res.status(status).json({ statusCode: status, message });
  }
}
