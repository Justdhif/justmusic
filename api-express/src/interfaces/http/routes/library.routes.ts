import { Router } from 'express';
import {
  playbackProgressSchema,
  recordPlaybackSchema,
  trackRefSchema,
} from '../../../application/validation/library.dto.js';
import { services } from '../../../container.js';
import {
  asyncHandler,
  getAuthUser,
  getPathParam,
  parseBody,
} from '../http.helpers.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router: Router = Router();

router.get(
  '/library',
  requireAuth,
  asyncHandler((req) => services.library.getLibrary(getAuthUser(req).id)),
);
router.post(
  '/library/likes',
  requireAuth,
  asyncHandler(
    (req) =>
      services.library.likeTrack(
        getAuthUser(req).id,
        parseBody(trackRefSchema, req.body),
      ),
    201,
  ),
);
router.delete(
  '/library/likes/:id',
  requireAuth,
  asyncHandler((req) =>
    services.library.unlikeTrack(
      getAuthUser(req).id,
      getPathParam(req, 'id'),
    ),
  ),
);
router.get(
  '/history',
  requireAuth,
  asyncHandler((req) => services.library.getHistory(getAuthUser(req).id)),
);
router.post(
  '/history',
  requireAuth,
  asyncHandler(
    (req) =>
      services.library.recordPlayback(
        getAuthUser(req).id,
        parseBody(recordPlaybackSchema, req.body),
      ),
    201,
  ),
);
router.patch(
  '/history/:id',
  requireAuth,
  asyncHandler((req) => {
    const { positionSec } = parseBody(playbackProgressSchema, req.body);
    return services.library.updatePlaybackProgress(
      getAuthUser(req).id,
      getPathParam(req, 'id'),
      positionSec,
    );
  }),
);
router.delete(
  '/history',
  requireAuth,
  asyncHandler((req) => services.library.clearHistory(getAuthUser(req).id)),
);

export default router;
