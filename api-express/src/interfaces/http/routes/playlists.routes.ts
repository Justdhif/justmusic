import { Router } from 'express';
import {
  addPlaylistTrackSchema,
  createPlaylistSchema,
  deletePlaylistCoverSchema,
  importPlaylistSchema,
  playlistCoverUploadUrlSchema,
  saveImportedPlaylistSchema,
  setPlaylistPinSchema,
  updatePlaylistSchema,
} from '../../../application/validation/playlists.dto.js';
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
  '/playlists',
  requireAuth,
  asyncHandler((req) => services.playlists.list(getAuthUser(req).id)),
);
router.post(
  '/playlists',
  requireAuth,
  asyncHandler(
    (req) =>
      services.playlists.create(
        getAuthUser(req).id,
        parseBody(createPlaylistSchema, req.body),
      ),
    201,
  ),
);
router.post(
  '/playlists/cover/upload-url',
  requireAuth,
  asyncHandler(
    (req) =>
      services.playlists.createCoverUploadUrl(
        getAuthUser(req).id,
        parseBody(playlistCoverUploadUrlSchema, req.body),
      ),
    201,
  ),
);
router.delete(
  '/playlists/cover',
  requireAuth,
  asyncHandler((req) =>
    services.playlists.deleteUploadedCover(
      getAuthUser(req).id,
      parseBody(deletePlaylistCoverSchema, req.body).imageUrl,
    ),
  ),
);
router.post(
  '/playlists/import/preview',
  requireAuth,
  asyncHandler(
    (req) =>
      services.playlistImport.previewPlaylist(
        parseBody(importPlaylistSchema, req.body).url,
      ),
    201,
  ),
);
router.post(
  '/playlists/import',
  requireAuth,
  asyncHandler(
    (req) =>
      services.playlistImport.savePlaylist(
        getAuthUser(req).id,
        parseBody(saveImportedPlaylistSchema, req.body),
      ),
    201,
  ),
);
router.get(
  '/playlists/:id',
  requireAuth,
  asyncHandler((req) =>
    services.playlists.get(getAuthUser(req).id, getPathParam(req, 'id')),
  ),
);
router.patch(
  '/playlists/:id',
  requireAuth,
  asyncHandler((req) =>
    services.playlists.update(
      getAuthUser(req).id,
      getPathParam(req, 'id'),
      parseBody(updatePlaylistSchema, req.body),
    ),
  ),
);
router.patch(
  '/playlists/:id/pin',
  requireAuth,
  asyncHandler((req) =>
    services.playlists.setPinned(
      getAuthUser(req).id,
      getPathParam(req, 'id'),
      parseBody(setPlaylistPinSchema, req.body).pinned,
    ),
  ),
);
router.delete(
  '/playlists/:id',
  requireAuth,
  asyncHandler((req) =>
    services.playlists.remove(getAuthUser(req).id, getPathParam(req, 'id')),
  ),
);
router.post(
  '/playlists/:id/tracks',
  requireAuth,
  asyncHandler(
    (req) =>
      services.playlists.addTrack(
        getAuthUser(req).id,
        getPathParam(req, 'id'),
        parseBody(addPlaylistTrackSchema, req.body),
      ),
    201,
  ),
);
router.delete(
  '/playlists/:id/tracks/:trackId',
  requireAuth,
  asyncHandler((req) =>
    services.playlists.removeTrack(
      getAuthUser(req).id,
      getPathParam(req, 'id'),
      getPathParam(req, 'trackId'),
    ),
  ),
);

export default router;
