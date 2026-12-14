import { Router } from 'express';
import { services } from '../../../container.js';
import { asyncHandler, getPathParam } from '../http.helpers.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router: Router = Router();

router.get('/home', requireAuth, asyncHandler(() => services.music.getHome()));
router.get(
  '/search',
  requireAuth,
  asyncHandler((req) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const category =
      typeof req.query.category === 'string'
        ? req.query.category
        : 'all';
    return services.music.search(query, category);
  }),
);
router.get(
  '/tracks/:id',
  requireAuth,
  asyncHandler((req) => services.music.getTrack(getPathParam(req, 'id'))),
);
router.get(
  '/tracks/:id/lyrics',
  requireAuth,
  asyncHandler((req) => services.music.getLyrics(getPathParam(req, 'id'))),
);
router.get(
  '/artists/:id',
  requireAuth,
  asyncHandler((req) => services.music.getArtist(getPathParam(req, 'id'))),
);
router.get(
  '/albums/:id',
  requireAuth,
  asyncHandler((req) => services.music.getAlbum(getPathParam(req, 'id'))),
);
router.get(
  '/sources/:trackId',
  requireAuth,
  asyncHandler((req) =>
    services.music.getSources(getPathParam(req, 'trackId')),
  ),
);

export default router;
