import express from 'express';
import cors from 'cors';
import http from 'http';
import dotenv from 'dotenv';
import { initWebSocket } from './ws';
import { startSweeper } from './sweeper';
import { startSeeder } from './seeder';
import moviesRouter from './routes/movies';
import showtimesRouter from './routes/showtimes';
import reservationsRouter from './routes/reservations';
import adminRouter from './routes/admin';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/movies', moviesRouter);
app.use('/api/showtimes', showtimesRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api/admin', adminRouter);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

const server = http.createServer(app);
initWebSocket(server);
startSweeper();
startSeeder();

const PORT = Number(process.env.PORT || 4000);
server.listen(PORT, () => console.log(`🎬 Cinema API listening on :${PORT}`));