import express from "express";
import cors from "cors";
import { withOneMinuteLogs } from "@oneminutelogs/express";
import { ApiResponse } from "./types/common.types.js";
import { API_PREFIX } from "./config/constants.js";
import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.js";
import { notFoundHandler } from "./middleware/not-found.middleware.js";
import { errorHandler } from "./middleware/error.middleware.js";

export const app = express();

app.disable("x-powered-by");
app.use(
  `${API_PREFIX}/connects/webhook`,
  express.raw({ type: "application/json" }),
);
app.use(
  withOneMinuteLogs(
    {
      apiKey: process.env.ONE_MINUTE_LOGS_API_KEY!,
      projectName: "ZialemMarketplace",
      environment: env.nodeEnv,
    },
    {
      autoLogRequests: false,
    },
  ),
);
app.use(express.json({ limit: "20mb" }));
app.use(cors());
app.use(express.urlencoded({ extended: true }));

app.get("/", (_request, response) => {
  const body: ApiResponse<never> = {
    success: true,
    message: "zialemMarketplace.io API is running",
  };

  response.status(200).json(body);
});

app.use(API_PREFIX, apiRouter);
app.use(notFoundHandler);
app.use(errorHandler);
