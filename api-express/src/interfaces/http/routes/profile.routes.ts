import { Router } from 'express';
import {
  avatarUploadUrlSchema,
  googleAvatarSchema,
  initialsAvatarSchema,
} from '../../../application/validation/profile-avatar.dto.js';
import { completeProfileSchema } from '../../../application/validation/profile.dto.js';
import { services } from '../../../container.js';
import {
  asyncHandler,
  getAuthUser,
  parseBody,
} from '../http.helpers.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router: Router = Router();

router.get(
  '/profile',
  requireAuth,
  asyncHandler((req) => services.profile.getProfile(getAuthUser(req).id)),
);
router.post(
  '/profile',
  requireAuth,
  asyncHandler(
    (req) =>
      services.profile.completeProfile(
        getAuthUser(req).id,
        parseBody(completeProfileSchema, req.body),
      ),
    201,
  ),
);
router.post(
  '/profile/avatar/upload-url',
  requireAuth,
  asyncHandler(
    (req) =>
      services.profileAvatar.createUploadUrl(
        getAuthUser(req).id,
        parseBody(avatarUploadUrlSchema, req.body),
      ),
    201,
  ),
);
router.post(
  '/profile/avatar/initials',
  requireAuth,
  asyncHandler(
    (req) =>
      services.profileAvatar.createInitialsAvatar(
        getAuthUser(req).id,
        parseBody(initialsAvatarSchema, req.body).name,
      ),
    201,
  ),
);
router.post(
  '/profile/avatar/google',
  requireAuth,
  asyncHandler(
    (req) =>
      services.profileAvatar.copyGoogleAvatar(
        getAuthUser(req).id,
        parseBody(googleAvatarSchema, req.body).imageUrl,
      ),
    201,
  ),
);

export default router;
