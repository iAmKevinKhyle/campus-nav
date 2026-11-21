import * as SQLite from 'expo-sqlite';
import { sampleFacilities } from '../data/seed';
import { Facility } from '../types/campus';

const DB_NAME = 'campusnav.db';
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) dbPromise = SQLite.openDatabaseAsync(DB_NAME);
  return dbPromise;
}

export async function initializeDatabase(): Promise<void> {
  const db = await getDb();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS facilities (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      building_id TEXT NOT NULL,
      building_name TEXT NOT NULL,
      floor_number INTEGER NOT NULL,
      floor_label TEXT NOT NULL,
      room_label TEXT NOT NULL,
      destination_node_id TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS buildings (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      latitude REAL,
      longitude REAL
    );
    CREATE TABLE IF NOT EXISTS floors (
      id TEXT PRIMARY KEY NOT NULL,
      building_id TEXT NOT NULL,
      floor_number INTEGER NOT NULL,
      floor_label TEXT NOT NULL,
      floor_plan_asset TEXT
    );
    CREATE TABLE IF NOT EXISTS indoor_nodes (
      id TEXT PRIMARY KEY NOT NULL,
      building_id TEXT NOT NULL,
      floor_number INTEGER NOT NULL,
      kind TEXT NOT NULL,
      label TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS indoor_edges (
      id TEXT PRIMARY KEY NOT NULL,
      from_node_id TEXT NOT NULL,
      to_node_id TEXT NOT NULL,
      distance_meters REAL NOT NULL,
      accessible INTEGER NOT NULL DEFAULT 1
    );
  `);

  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM facilities'
  );

  if ((row?.count ?? 0) === 0) {
    for (const f of sampleFacilities) {
      await db.runAsync(
        `INSERT INTO facilities
        (id, name, category, building_id, building_name, floor_number, floor_label, room_label, destination_node_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        f.id, f.name, f.category, f.buildingId, f.buildingName,
        f.floorNumber, f.floorLabel, f.roomLabel, f.destinationNodeId
      );
    }
  }
}

export async function listFacilities(): Promise<Facility[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<any>(
    `SELECT id, name, category, building_id AS buildingId,
      building_name AS buildingName, floor_number AS floorNumber,
      floor_label AS floorLabel, room_label AS roomLabel,
      destination_node_id AS destinationNodeId
     FROM facilities ORDER BY name`
  );
  return rows as Facility[];
}
