import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'cinema',
  waitForConnections: true,
  connectionLimit: 10,
  // Use local time consistently so NOW() / DATE_ADD(NOW(), ...) work naturally
  timezone: 'local',
  dateStrings: true,
});