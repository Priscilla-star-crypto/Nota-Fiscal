import fs from 'fs';
import path from 'path';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  auditLogs,
  catalogItems,
  clients,
  dasGuides,
  invoices,
  meiProfiles,
  users,
} from '@/src/db/schema';

describe('PostgreSQL Schema & Drizzle Migrations', () => {
  it('defines all NotaMEI tables with tenant ownerId and userId foreign keys', () => {
    const tables = [
      { table: users, expectedName: 'users' },
      { table: meiProfiles, expectedName: 'mei_profiles' },
      { table: clients, expectedName: 'clients' },
      { table: catalogItems, expectedName: 'catalog_items' },
      { table: invoices, expectedName: 'invoices' },
      { table: dasGuides, expectedName: 'das_guides' },
      { table: auditLogs, expectedName: 'audit_logs' },
    ];

    for (const { table, expectedName } of tables) {
      const config = getTableConfig(table);
      expect(config.name).toBe(expectedName);
      if (expectedName !== 'users') {
        const colNames = config.columns.map((c) => c.name);
        expect(colNames).toContain('owner_id');
        expect(colNames).toContain('user_id');
        expect(config.foreignKeys.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('includes Reforma Tributária (IBS/CBS) and 5-year XML retention columns in invoices', () => {
    const config = getTableConfig(invoices);
    const colNames = config.columns.map((c) => c.name);
    expect(colNames).toContain('ibs_cbs_modo');
    expect(colNames).toContain('cst_ibs_cbs');
    expect(colNames).toContain('c_class_trib');
    expect(colNames).toContain('valor_ibs');
    expect(colNames).toContain('valor_cbs');
    expect(colNames).toContain('xml_retencao_ate');
    expect(colNames).toContain('xml_hash_sha256');
  });

  it('generates valid PostgreSQL DDL migration file in drizzle/', () => {
    const drizzleDir = path.resolve(process.cwd(), 'drizzle');
    expect(fs.existsSync(drizzleDir)).toBe(true);

    const sqlFiles = fs.readdirSync(drizzleDir).filter((f) => f.endsWith('.sql'));
    expect(sqlFiles.length).toBeGreaterThanOrEqual(1);

    const migrationSql = fs.readFileSync(path.join(drizzleDir, sqlFiles[0]), 'utf8');
    expect(migrationSql).toContain('CREATE TABLE "users"');
    expect(migrationSql).toContain('CREATE TABLE "mei_profiles"');
    expect(migrationSql).toContain('CREATE TABLE "clients"');
    expect(migrationSql).toContain('CREATE TABLE "catalog_items"');
    expect(migrationSql).toContain('CREATE TABLE "invoices"');
    expect(migrationSql).toContain('CREATE TABLE "das_guides"');
    expect(migrationSql).toContain('CREATE TABLE "audit_logs"');
    expect(migrationSql).toContain('ON DELETE cascade');
  });

  it('generates Supabase SQL migration with RLS policies and normalizes /rest/v1/ URL', async () => {
    const supaDir = path.resolve(process.cwd(), 'supabase/migrations');
    expect(fs.existsSync(supaDir)).toBe(true);

    const files = fs.readdirSync(supaDir).filter((f) => f.endsWith('.sql'));
    expect(files.length).toBeGreaterThanOrEqual(1);

    const sql = fs.readFileSync(path.join(supaDir, files[0]), 'utf8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.mei_profiles');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.invoices');
    expect(sql).toContain('CONSTRAINT clients_owner_ext_unique UNIQUE (owner_id, external_id)');
    expect(sql).toContain('ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('CREATE POLICY invoices_owner_policy');

    const { normalizeSupabaseUrl } = await import('@/src/lib/supabase-server');
    expect(normalizeSupabaseUrl('https://bzvgvkcwywihlkvfplcn.supabase.co/rest/v1/')).toBe(
      'https://bzvgvkcwywihlkvfplcn.supabase.co'
    );
  });
});
