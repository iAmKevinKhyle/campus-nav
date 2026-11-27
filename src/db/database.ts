
import * as SQLite from 'expo-sqlite';
import {
  sampleFacilities,
  sampleCampusPlaces,
} from '../data/seed';
import {
  BuildingFloor,
  Facility,
  CampusPlace,
} from '../types/campus';

const DB_NAME = 'campusnav.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME);
  }
  return dbPromise;
}

export async function initializeDatabase(): Promise<void> {
  const db = await getDb();

  // Create database tables.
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

    CREATE TABLE IF NOT EXISTS campus_places (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT,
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

    CREATE TABLE IF NOT EXISTS outdoor_nodes (
      id TEXT PRIMARY KEY NOT NULL,
      label TEXT NOT NULL,
      kind TEXT NOT NULL,
      latitude REAL,
      longitude REAL
    );

    CREATE TABLE IF NOT EXISTS outdoor_edges (
      id TEXT PRIMARY KEY NOT NULL,
      from_node_id TEXT NOT NULL,
      to_node_id TEXT NOT NULL,
      distance_meters REAL NOT NULL,
      path_type TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_facilities_building
      ON facilities(building_id);

    CREATE INDEX IF NOT EXISTS idx_facilities_name
      ON facilities(name);

    CREATE INDEX IF NOT EXISTS idx_campus_places_name
      ON campus_places(name);

    CREATE INDEX IF NOT EXISTS idx_indoor_nodes_building_floor
      ON indoor_nodes(building_id, floor_number);

    CREATE INDEX IF NOT EXISTS idx_outdoor_edges_from
      ON outdoor_edges(from_node_id);
  `);

  // Remove only the three fictional starter records.
  await db.runAsync(
    `DELETE FROM facilities
     WHERE id IN (?, ?, ?)`,
    'facility-library',
    'facility-registrar',
    'facility-lab'
  );

  // Insert or update surveyed indoor facilities.
  for (const f of sampleFacilities) {
    await db.runAsync(
      `INSERT OR REPLACE INTO facilities (
        id,
        name,
        category,
        building_id,
        building_name,
        floor_number,
        floor_label,
        room_label,
        destination_node_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      f.id,
      f.name,
      f.category,
      f.buildingId,
      f.buildingName,
      f.floorNumber,
      f.floorLabel,
      f.roomLabel,
      f.destinationNodeId
    );
  }

  // Insert or update outdoor campus places.
  for (const place of sampleCampusPlaces) {
    await db.runAsync(
      `INSERT OR REPLACE INTO campus_places (
        id,
        name,
        category,
        description,
        destination_node_id
      ) VALUES (?, ?, ?, ?, ?)`,
      place.id,
      place.name,
      place.category,
      place.description ?? null,
      place.destinationNodeId
    );
  }

  // Known campus buildings.
  const buildings = [
    { id: 'building-1', name: 'Building 1' },
    { id: 'building-2', name: 'Building 2' },
    { id: 'building-3', name: 'Building 3' },
    { id: 'hostel', name: 'CvSU Hostel' },
    { id: 'gymnasium', name: 'Gymnasium' },
  ];

  for (const building of buildings) {
    await db.runAsync(
      `INSERT INTO buildings (id, name)
       VALUES (?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name`,
      building.id,
      building.name
    );
  }

  // Surveyed floors.
  // Ground Floor = 0; Second Floor = 2, etc.
  const floors = [
    // Building 1
    { id: 'b1-floor-0', buildingId: 'building-1', number: 0, label: 'Ground Floor' },
    { id: 'b1-floor-2', buildingId: 'building-1', number: 2, label: '2nd Floor' },

    // Building 2
    { id: 'b2-floor-0', buildingId: 'building-2', number: 0, label: 'Ground Floor' },
    { id: 'b2-floor-2', buildingId: 'building-2', number: 2, label: '2nd Floor' },

    // Building 3
    { id: 'b3-floor-0', buildingId: 'building-3', number: 0, label: 'Ground Floor' },
    { id: 'b3-floor-2', buildingId: 'building-3', number: 2, label: '2nd Floor' },
    { id: 'b3-floor-3', buildingId: 'building-3', number: 3, label: '3rd Floor' },
    { id: 'b3-floor-4', buildingId: 'building-3', number: 4, label: '4th Floor' },
    { id: 'b3-floor-5', buildingId: 'building-3', number: 5, label: '5th Floor' },

    // Hostel
    { id: 'hostel-floor-0', buildingId: 'hostel', number: 0, label: 'Ground Floor' },
    { id: 'hostel-floor-2', buildingId: 'hostel', number: 2, label: '2nd Floor' },

    // Gymnasium
    { id: 'gym-floor-0', buildingId: 'gymnasium', number: 0, label: 'Ground Floor' },
  ];

  for (const floor of floors) {
    await db.runAsync(
      `INSERT INTO floors (
        id,
        building_id,
        floor_number,
        floor_label
      ) VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        building_id = excluded.building_id,
        floor_number = excluded.floor_number,
        floor_label = excluded.floor_label`,
      floor.id,
      floor.buildingId,
      floor.number,
      floor.label
    );
  }

  // Create outdoor destination nodes.
  // Coordinates remain NULL until manually pinned.
  for (const place of sampleCampusPlaces) {
    let kind = 'landmark';

    if (place.category === 'Entrance') {
      kind = 'gate';
    } else if (place.category === 'Building') {
      kind = 'building-entrance';
    }

    await db.runAsync(
      `INSERT INTO outdoor_nodes (
        id,
        label,
        kind
      ) VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        label = excluded.label,
        kind = excluded.kind`,
      place.destinationNodeId,
      place.name,
      kind
    );
  }
}

// Retrieve all indoor facilities.
export async function listFacilities(): Promise<Facility[]> {
  const db = await getDb();

  const rows = await db.getAllAsync<Facility>(
    `SELECT
      id,
      name,
      category,
      building_id AS buildingId,
      building_name AS buildingName,
      floor_number AS floorNumber,
      floor_label AS floorLabel,
      room_label AS roomLabel,
      destination_node_id AS destinationNodeId
    FROM facilities
    ORDER BY name`
  );

  return rows;
}

// Retrieve outdoor campus destinations.
export async function listCampusPlaces(): Promise<CampusPlace[]> {
  const db = await getDb();

  const rows = await db.getAllAsync<CampusPlace>(
    `SELECT
      id,
      name,
      category,
      description,
      destination_node_id AS destinationNodeId
    FROM campus_places
    ORDER BY name`
  );

  return rows;
}

export async function listBuildingFloors(
  buildingId: string
): Promise<BuildingFloor[]> {
  const db = await getDb();

  return db.getAllAsync<BuildingFloor>(
    `SELECT
      id,
      building_id AS buildingId,
      floor_number AS floorNumber,
      floor_label AS floorLabel,
      floor_plan_asset AS floorPlanAsset
    FROM floors
    WHERE building_id = ?
    ORDER BY floor_number`,
    buildingId
  );
}
