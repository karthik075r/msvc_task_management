import { Router } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { userRepository } from "../repository/user.repository";

const router = Router();

const SALT_ROUNDS = 10;

const idParamSchema = z.object({
  id: z.uuid(),
});

const listUsersQuerySchema = z.object({
  is_active: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(191, "Email must be at most 191 characters")
  .pipe(z.email());

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(255),
  is_active: z.boolean().optional(),
});

const updateUserSchema = z
  .object({
    name: z.string().trim().min(1, "Name cannot be empty").max(100).optional(),
    email: emailSchema.optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(255)
      .optional(),
    is_active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

function isDuplicateEntryError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === "ER_DUP_ENTRY"
  );
}

router.post("/", async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: z.flattenError(parsed.error).fieldErrors,
    });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, SALT_ROUNDS);

  try {
    const user = await userRepository.create({
      name: parsed.data.name,
      email: parsed.data.email,
      password: passwordHash,
      is_active: parsed.data.is_active,
    });

    res.status(201).json({
      success: true,
      message: "User created successfully",
      data: user,
    });
  } catch (err) {
    if (isDuplicateEntryError(err)) {
      res.status(409).json({
        success: false,
        message: "A user with this email already exists",
      });
      return;
    }
    throw err;
  }
});

router.get("/", async (req, res) => {
  const parsed = listUsersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid query parameters",
      errors: z.flattenError(parsed.error).fieldErrors,
    });
    return;
  }

  const users = await userRepository.findAll(parsed.data);

  res.status(200).json({
    success: true,
    data: users,
    meta: {
      count: users.length,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    },
  });
});

router.get("/:id", async (req, res) => {
  const parsed = idParamSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
    return;
  }

  const user = await userRepository.findById(parsed.data.id);
  if (!user) {
    res.status(404).json({
      success: false,
      message: "User not found",
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: user,
  });
});

router.patch("/:id", async (req, res) => {
  const parsedParams = idParamSchema.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
    return;
  }

  const parsedBody = updateUserSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: z.flattenError(parsedBody.error),
    });
    return;
  }

  const updatePayload = { ...parsedBody.data };
  if (updatePayload.password !== undefined) {
    updatePayload.password = await bcrypt.hash(
      updatePayload.password,
      SALT_ROUNDS
    );
  }

  try {
    const user = await userRepository.update(
      parsedParams.data.id,
      updatePayload
    );

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: user,
    });
  } catch (err) {
    if (isDuplicateEntryError(err)) {
      res.status(409).json({
        success: false,
        message: "A user with this email already exists",
      });
      return;
    }
    throw err;
  }
});

router.delete("/:id", async (req, res) => {
  const parsed = idParamSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
    return;
  }

  const deleted = await userRepository.delete(parsed.data.id);
  if (!deleted) {
    res.status(404).json({
      success: false,
      message: "User not found",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "User deleted successfully",
  });
});

export default router;
