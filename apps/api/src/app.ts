import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import Fastify, { type FastifyInstance } from "fastify";
import {
  analyticsFilterSchema,
  issueFiltersSchema,
  routeLifecycleInputSchema,
  routeOptimizationInputSchema,
  routeStopUpdateInputSchema,
  storesFilterSchema,
} from "@shelfiq/shared";
import { z, ZodError } from "zod";
import { mimeForStorageKey } from "./storage/image-storage.js";
import { HttpError, NotFoundError } from "./errors.js";
import {
  arrays,
  dashboardDetailsResponse,
  dashboardSummaryResponse,
  issueDetailResponse,
  issuesResponse,
  opportunityNetworkSummaryResponse,
  routeResponse,
  scanCreateResponse,
  scanDetailResponse,
  scanStatusResponse,
  storeDetailResponse,
  storesResponse,
  validateResponse,
  visitDetailResponse,
} from "./response-schemas.js";
import type { AppServices } from "./services/types.js";

const idSchema = z.object({ id: z.string().min(1).max(100) });
const routeStopParamsSchema = z.object({
  id: z.string().min(1).max(100),
  stopId: z.string().min(1).max(100),
});
const errorBody = (code: string, message: string, details?: unknown) => ({
  error: { code, message, ...(details ? { details } : {}) },
});

export async function buildApp(
  services: AppServices,
  corsOrigin = "http://localhost:5173",
  maxUploadBytes = 8 * 1024 * 1024,
): Promise<FastifyInstance> {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test" });
  await app.register(cors, {
    origin: corsOrigin
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  });
  await app.register(multipart, {
    limits: { files: 1, fileSize: maxUploadBytes, fields: 3 },
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError)
      return reply
        .status(400)
        .send(
          errorBody(
            "VALIDATION_ERROR",
            "The request parameters are invalid.",
            error.flatten(),
          ),
        );
    if (error instanceof NotFoundError)
      return reply.status(404).send(errorBody(error.code, error.message));
    if (error instanceof HttpError)
      return reply
        .status(error.statusCode)
        .send(errorBody(error.code, error.message));
    if (
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      error.statusCode === 413
    )
      return reply
        .status(413)
        .send(
          errorBody("FILE_TOO_LARGE", "The image exceeds the upload limit."),
        );
    app.log.error(error);
    return reply
      .status(500)
      .send(errorBody("INTERNAL_ERROR", "An unexpected error occurred."));
  });

  app.get("/health", () => ({ status: "ok" }));
  app.get("/uploads/:key", async (request, reply) => {
    const key = z
      .object({ key: z.string().regex(/^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i) })
      .parse(request.params).key;
    const image = await services.storage.read(key).catch(() => {
      throw new NotFoundError("Image");
    });
    return reply
      .type(mimeForStorageKey(key))
      .header("Cache-Control", "private, max-age=3600")
      .send(Buffer.from(image));
  });
  app.get("/api/dashboard/summary", async (request) =>
    validateResponse(
      dashboardSummaryResponse,
      await services.analytics.summary(
        analyticsFilterSchema.parse(request.query),
      ),
    ),
  );
  app.get("/api/dashboard/trends", async (request) =>
    validateResponse(
      arrays.trends,
      await services.analytics.trends(
        analyticsFilterSchema.parse(request.query),
      ),
    ),
  );
  app.get("/api/dashboard/details", async (request) =>
    validateResponse(
      dashboardDetailsResponse,
      await services.analytics.details(
        analyticsFilterSchema.parse(request.query),
      ),
    ),
  );
  app.get("/api/stores", async (request) =>
    validateResponse(
      storesResponse,
      await services.catalog.stores(storesFilterSchema.parse(request.query)),
    ),
  );
  app.get("/api/stores/:id", async (request) =>
    validateResponse(
      storeDetailResponse,
      await services.catalog.store(idSchema.parse(request.params).id),
    ),
  );
  app.get("/api/stores/:id/visits", async (request) =>
    validateResponse(
      arrays.visits,
      await services.catalog.storeVisits(
        idSchema.parse(request.params).id,
        analyticsFilterSchema.parse(request.query),
      ),
    ),
  );
  app.get("/api/visits/:id", async (request) =>
    validateResponse(
      visitDetailResponse,
      await services.catalog.visit(idSchema.parse(request.params).id),
    ),
  );
  app.get("/api/scans/:id", async (request) =>
    validateResponse(
      scanDetailResponse,
      await services.catalog.scan(idSchema.parse(request.params).id),
    ),
  );
  app.get("/api/scans/:id/status", async (request) =>
    validateResponse(
      scanStatusResponse,
      await services.scans.status(idSchema.parse(request.params).id),
    ),
  );
  app.post("/api/scans", async (request, reply) => {
    let storeId = "";
    let categoryId = "";
    let routeStopId = "";
    let image: Uint8Array | undefined;
    let claimedMimeType = "";
    for await (const part of request.parts()) {
      if (part.type === "file") {
        if (image)
          throw new HttpError(
            400,
            "TOO_MANY_FILES",
            "Upload exactly one image.",
          );
        claimedMimeType = part.mimetype;
        image = await part.toBuffer();
        if (part.file.truncated)
          throw new HttpError(
            413,
            "FILE_TOO_LARGE",
            "The image exceeds the upload limit.",
          );
      } else if (part.fieldname === "storeId") storeId = String(part.value);
      else if (part.fieldname === "categoryId") categoryId = String(part.value);
      else if (part.fieldname === "routeStopId")
        routeStopId = String(part.value);
    }
    const fields = z
      .object({
        storeId: z.string().cuid(),
        categoryId: z.string().cuid(),
        routeStopId: z.string().cuid().optional(),
      })
      .parse({ storeId, categoryId, routeStopId: routeStopId || undefined });
    if (!image)
      throw new HttpError(
        400,
        "IMAGE_REQUIRED",
        "Select a shelf image to analyze.",
      );
    const created = await services.scans.create({
      ...fields,
      claimedMimeType,
      data: image,
    });
    return reply
      .status(201)
      .send(validateResponse(scanCreateResponse, created));
  });
  app.get("/api/issues", async (request) =>
    validateResponse(
      issuesResponse,
      await services.issues.list(issueFiltersSchema.parse(request.query)),
    ),
  );
  app.get("/api/issues/:id", async (request) =>
    validateResponse(
      issueDetailResponse,
      await services.issues.detail(idSchema.parse(request.params).id),
    ),
  );
  app.get("/api/routes/opportunities/summary", async () =>
    validateResponse(
      opportunityNetworkSummaryResponse,
      await services.routes.opportunitySummary(),
    ),
  );
  app.post("/api/routes/optimize", async (request) =>
    validateResponse(
      routeResponse,
      await services.routes.optimize(
        routeOptimizationInputSchema.parse(request.body),
      ),
    ),
  );
  app.post("/api/routes", async (request, reply) =>
    reply
      .status(201)
      .send(
        validateResponse(
          routeResponse,
          await services.routes.create(
            routeOptimizationInputSchema.parse(request.body),
          ),
        ),
      ),
  );
  app.get("/api/routes/:id", async (request) =>
    validateResponse(
      routeResponse,
      await services.routes.detail(idSchema.parse(request.params).id),
    ),
  );
  app.patch("/api/routes/:id", async (request) =>
    validateResponse(
      routeResponse,
      await services.routes.updateRoute(
        idSchema.parse(request.params).id,
        routeLifecycleInputSchema.parse(request.body),
      ),
    ),
  );
  app.patch("/api/routes/:id/stops/:stopId", async (request) => {
    const params = routeStopParamsSchema.parse(request.params);
    return validateResponse(
      routeResponse,
      await services.routes.updateStop(
        params.id,
        params.stopId,
        routeStopUpdateInputSchema.parse(request.body),
      ),
    );
  });
  app.get("/api/products", async () =>
    validateResponse(arrays.products, await services.catalog.products()),
  );
  app.get("/api/categories", async () =>
    validateResponse(arrays.lookups, await services.catalog.categories()),
  );
  app.get("/api/retailers", async () =>
    validateResponse(arrays.lookups, await services.catalog.retailers()),
  );
  app.get("/api/regions", async () =>
    validateResponse(arrays.regions, await services.catalog.regions()),
  );
  return app;
}
