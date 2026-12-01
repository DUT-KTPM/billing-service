import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { DataSource } from 'typeorm';
import { createMigrationOptions } from '../config/database.config';

if (existsSync('.env')) loadEnvFile('.env');

// Migration CLI uses the direct endpoint only, on the same owned runtime DB.
export default new DataSource(
  createMigrationOptions(
    process.env.DIRECT_DATABASE_URL,
    process.env.DATABASE_URL,
  ),
);
