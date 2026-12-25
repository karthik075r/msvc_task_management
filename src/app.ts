import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(pinoHttp());

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Task Management API is running",
    timestamp: new Date().toISOString(),
  });
});

export default app;
