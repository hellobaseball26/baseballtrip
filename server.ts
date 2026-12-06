import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clearSessionCookie,
  getSessionFromRequest,
  setSessionCookie,
  verifyMutationCsrf,
} from './server/session.ts';
import {
  deleteTravelItinerary,
  getFanById,
  getPlaceById,
  getRecommendations,
  getSavedTravelsByFan,
  queryPlaces,
  registerFan,
  runTiDBConnectionTest,
  saveTravelItinerary,
  updateTravelItinerary,
} from './server/tidb.ts';
import type {
  RegisterTravelerRequest,
  SaveTravelRequest,
  TripType,
  UpdateTravelRequest,
} from './src/types/tidb.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/db-test', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await runTiDBConnectionTest();
    res.status(result.connected ? 200 : 503).json(result);
  });

  app.get('/api/session/me', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSessionFromRequest(req);
    if (!session) {
      res.json({ authenticated: false, traveler: null });
      return;
    }

    const result = await getFanById(session.fanId);
    if (!result.connected) {
      res.status(503).json({
        authenticated: false,
        traveler: null,
        safeMessage: result.safeMessage,
      });
      return;
    }

    if (!result.fan) {
      clearSessionCookie(req, res);
      res.json({ authenticated: false, traveler: null });
      return;
    }

    res.json({ authenticated: true, traveler: result.fan });
  });

  app.post('/api/session/register', verifyMutationCsrf, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body || {}) as Partial<RegisterTravelerRequest>;
    const replaceExisting = body.replaceExisting === true;

    const existingSession = getSessionFromRequest(req);
    if (existingSession && !replaceExisting) {
      const existingFan = await getFanById(existingSession.fanId);
      if (existingFan.connected && existingFan.fan) {
        res.status(200).json({
          registered: true,
          created: false,
          traveler: existingFan.fan,
          message: '현재 여행 세션의 여행자 정보를 그대로 유지합니다.',
        });
        return;
      }
    }

    const result = await registerFan({
      nickname: String(body.nickname ?? ''),
      favoriteTeam: String(body.favorite_team ?? ''),
    });

    if (!result.registered || !result.traveler) {
      const status =
        result.errorCode === 'INVALID_NICKNAME' || result.errorCode === 'INVALID_TEAM'
          ? 400
          : 503;
      res.status(status).json(result);
      return;
    }

    setSessionCookie(req, res, result.traveler.fan_id);
    res.status(201).json(result);
  });

  app.post('/api/session/clear', verifyMutationCsrf, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    clearSessionCookie(req, res);
    res.json({ cleared: true });
  });

  app.get('/api/places/:placeId', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const placeId = Number.parseInt(String(req.params.placeId ?? ''), 10);
    if (!Number.isInteger(placeId) || placeId <= 0) {
      res.status(400).json({
        connected: true,
        found: false,
        place: null,
        stadium: null,
        safeMessage: '유효하지 않은 관광시설 ID입니다.',
      });
      return;
    }
    const result = await getPlaceById(placeId);
    if (!result.connected) {
      res.status(503).json(result);
      return;
    }
    res.status(result.found ? 200 : 404).json(result);
  });

  app.get('/api/places', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const stadiumId =
      typeof req.query.stadiumId === 'string' ? req.query.stadiumId.trim() : undefined;
    const typeId =
      typeof req.query.typeId === 'string' ? req.query.typeId.trim() : undefined;
    const indoor =
      typeof req.query.indoor === 'string' ? req.query.indoor.trim() : undefined;
    const maxDistance =
      typeof req.query.maxDistance === 'string'
        ? Number.parseInt(req.query.maxDistance, 10)
        : undefined;
    const search =
      typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : undefined;
    const sort =
      typeof req.query.sort === 'string' ? req.query.sort.trim() : undefined;
    const page =
      typeof req.query.page === 'string' ? Number.parseInt(req.query.page, 10) : 1;
    const pageSize =
      typeof req.query.pageSize === 'string'
        ? Number.parseInt(req.query.pageSize, 10)
        : 12;

    const result = await queryPlaces({
      stadiumId,
      typeId,
      indoor,
      maxDistance:
        maxDistance !== undefined && Number.isFinite(maxDistance)
          ? maxDistance
          : undefined,
      search,
      sort,
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 12,
    });

    res.status(result.connected ? 200 : 503).json(result);
  });

  app.get('/api/recommendations', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const stadiumId = Number.parseInt(String(req.query.stadiumId ?? '1'), 10);
    const tripType: TripType =
      req.query.tripType === 'overnight' ? 'overnight' : 'day_trip';
    const gameCancel = req.query.gameCancel === 'true' || req.query.gameCancel === '1';
    const allowedDistances = [1000, 3000, 5000];
    const rawDist = Number.parseInt(String(req.query.maxDistance ?? '3000'), 10);
    const maxDistance = allowedDistances.includes(rawDist) ? rawDist : 3000;

    const rawOrigDist = Number.parseInt(
      String(req.query.originalMaxDistance ?? String(maxDistance)),
      10,
    );
    const originalMaxDistance = allowedDistances.includes(rawOrigDist)
      ? Math.min(rawOrigDist, maxDistance)
      : maxDistance;

    if (!Number.isInteger(stadiumId) || stadiumId <= 0) {
      res.status(400).json({
        connected: false,
        errorCategory: 'INVALID_CONFIG',
        errorCode: 'INVALID_STADIUM_ID',
        safeMessage: '유효한 야구장 번호를 선택해 주세요.',
        detailHint: '등록된 5개 구장 중 하나를 선택해 주세요.',
      });
      return;
    }

    const result = await getRecommendations({
      stadiumId,
      tripType,
      gameCancel,
      maxDistance,
      originalMaxDistance,
    });

    res.status(result.connected ? 200 : 503).json(result);
  });

  app.get('/api/travels', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSessionFromRequest(req);
    if (!session) {
      res.json({ connected: true, authenticated: false, travels: [] });
      return;
    }
    const result = await getSavedTravelsByFan(session.fanId);
    res.status(result.connected ? 200 : 503).json({
      ...result,
      authenticated: true,
    });
  });

  app.post('/api/travels', verifyMutationCsrf, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSessionFromRequest(req);
    if (!session) {
      res.status(401).json({
        saved: false,
        errorCode: 'UNAUTHORIZED',
        safeMessage: '여행 일정을 저장하려면 먼저 여행자 등록을 진행해 주세요.',
      });
      return;
    }
    const body = req.body as SaveTravelRequest;
    const result = await saveTravelItinerary(session.fanId, body);
    res.status(result.saved ? 201 : 400).json(result);
  });

  app.put('/api/travels/:travelId', verifyMutationCsrf, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSessionFromRequest(req);
    if (!session) {
      res.status(401).json({
        updated: false,
        errorCode: 'UNAUTHORIZED',
        safeMessage: '세션이 만료되었거나 여행자 등록이 필요합니다.',
      });
      return;
    }
    const travelId = Number.parseInt(String(req.params.travelId ?? ''), 10);
    const body = req.body as UpdateTravelRequest;
    const result = await updateTravelItinerary(session.fanId, travelId, body);
    res.status(result.status).json(result.body);
  });

  app.delete('/api/travels/:travelId', verifyMutationCsrf, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = getSessionFromRequest(req);
    if (!session) {
      res.status(401).json({
        deleted: false,
        errorCode: 'UNAUTHORIZED',
        safeMessage: '세션이 만료되었거나 여행자 등록이 필요합니다.',
      });
      return;
    }
    const travelId = Number.parseInt(String(req.params.travelId ?? ''), 10);
    const result = await deleteTravelItinerary(session.fanId, travelId);
    res.status(result.status).json(result.body);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
