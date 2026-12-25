import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { pool } from "../database/mysql";

export interface User {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

interface UserRow extends RowDataPacket {
  id: string;
  name: string;
  email: string;
  is_active: number | boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  is_active?: boolean;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  password?: string;
  is_active?: boolean;
}

export interface ListUsersParams {
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

const PUBLIC_USER_COLUMNS =
  "id, name, email, is_active, created_at, updated_at";

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export const userRepository = {
  async create(data: CreateUserInput): Promise<User> {
    const id = randomUUID();
    const isActive = data.is_active ?? true;

    await pool.execute<ResultSetHeader>(
      `INSERT INTO users (id, name, email, password, is_active)
       VALUES (?, ?, ?, ?, ?)`,
      [id, data.name, data.email, data.password, isActive]
    );

    const created = await this.findById(id);
    if (!created) {
      throw new Error("Failed to fetch created user");
    }

    return created;
  },

  async findAll(params: ListUsersParams = {}): Promise<User[]> {
    const limit = Math.min(Math.max(Math.trunc(params.limit ?? 20), 1), 100);
    const offset = Math.max(Math.trunc(params.offset ?? 0), 0);

    const conditions: string[] = [];
    const values: (string | number | boolean)[] = [];

    if (params.is_active !== undefined) {
      conditions.push("is_active = ?");
      values.push(params.is_active);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [rows] = await pool.query<UserRow[]>(
      `SELECT ${PUBLIC_USER_COLUMNS}
       FROM users
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    return rows.map(mapUser);
  },

  async findById(id: string): Promise<User | null> {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT ${PUBLIC_USER_COLUMNS}
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id]
    );

    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findByEmail(email: string): Promise<User | null> {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT ${PUBLIC_USER_COLUMNS}
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email]
    );

    return rows[0] ? mapUser(rows[0]) : null;
  },

  async update(id: string, data: UpdateUserInput): Promise<User | null> {
    const fields: string[] = [];
    const values: (string | boolean)[] = [];

    if (data.name !== undefined) {
      fields.push("name = ?");
      values.push(data.name);
    }

    if (data.email !== undefined) {
      fields.push("email = ?");
      values.push(data.email);
    }

    if (data.password !== undefined) {
      fields.push("password = ?");
      values.push(data.password);
    }

    if (data.is_active !== undefined) {
      fields.push("is_active = ?");
      values.push(data.is_active);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE users
       SET ${fields.join(", ")}
       WHERE id = ?`,
      [...values, id]
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.findById(id);
  },

  async delete(id: string): Promise<boolean> {
    const [result] = await pool.execute<ResultSetHeader>(
      `DELETE FROM users WHERE id = ?`,
      [id]
    );

    return result.affectedRows > 0;
  },
};
