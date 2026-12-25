import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import userRoutes from "./routes/user.routes";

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

app.use("/api/v1/users", userRoutes);

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  req.log?.error(err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

export default app;
