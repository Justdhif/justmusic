import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash, randomUUID } from 'node:crypto';
import {
  MAX_AVATAR_BYTES,
  type AvatarContentType,
  type AvatarUploadUrlInput,
} from './profile-avatar.dto.js';

const BUCKET = 'avatars';
const UPLOAD_URL_EXPIRY_SECONDS = 300;
const AVATAR_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const EXTENSIONS: Record<AvatarContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

interface RemoteAvatar {
  body: Buffer;
  contentType: AvatarContentType;
  extension: string;
}

interface StorageConfig {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function getAvatarInitials(name: string): string {
  return (
    Array.from(name.trim()).slice(0, 2).join('').toLocaleUpperCase() || 'U'
  );
}

export function isGoogleAvatarUrl(imageUrl: string): boolean {
  try {
    const url = new URL(imageUrl);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      (url.hostname === 'googleusercontent.com' ||
        url.hostname.endsWith('.googleusercontent.com'))
    );
  } catch {
    return false;
  }
}

@Injectable()
export class ProfileAvatarService {
  private readonly logger = new Logger(ProfileAvatarService.name);
  private s3Client: S3Client | null = null;

  async createUploadUrl(userId: string, input: AvatarUploadUrlInput) {
    const { client, endpoint } = this.getStorage();
    const key = this.createKey(userId, EXTENSIONS[input.contentType]);

    try {
      const uploadUrl = await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          ContentType: input.contentType,
          ContentLength: input.fileSize,
          CacheControl: AVATAR_CACHE_CONTROL,
        }),
        { expiresIn: UPLOAD_URL_EXPIRY_SECONDS },
      );

      return {
        uploadUrl,
        imageUrl: this.getPublicUrl(endpoint, key),
      };
    } catch (error) {
      this.logStorageError('Could not create avatar upload URL', error);
      throw new ServiceUnavailableException(
        'Neon Object Storage could not prepare the avatar upload',
      );
    }
  }

  async createInitialsAvatar(userId: string, name: string) {
    const storage = this.getStorage();
    const initials = getAvatarInitials(name);
    const url = new URL('https://ui-avatars.com/api/');
    url.searchParams.set('name', initials);
    url.searchParams.set('length', '2');
    url.searchParams.set('format', 'png');
    url.searchParams.set('size', '256');
    url.searchParams.set('background', '22C55E');
    url.searchParams.set('color', '0F0F23');
    url.searchParams.set('bold', 'true');

    const avatar = await this.fetchRemoteAvatar(
      url,
      (hostname) => hostname === 'ui-avatars.com',
    );
    return this.storeAvatar(userId, avatar, storage);
  }

  async copyGoogleAvatar(userId: string, imageUrl: string) {
    if (!isGoogleAvatarUrl(imageUrl)) {
      throw new BadRequestException('The image URL is not a Google avatar');
    }

    const storage = this.getStorage();
    const avatar = await this.fetchRemoteAvatar(
      new URL(imageUrl),
      (hostname) =>
        hostname === 'googleusercontent.com' ||
        hostname.endsWith('.googleusercontent.com'),
    );
    return this.storeAvatar(userId, avatar, storage);
  }

  private async fetchRemoteAvatar(
    url: URL,
    isAllowedHost: (hostname: string) => boolean,
  ): Promise<RemoteAvatar> {
    if (
      url.protocol !== 'https:' ||
      !isAllowedHost(url.hostname) ||
      url.username ||
      url.password ||
      url.port
    ) {
      throw new BadRequestException('Avatar image URL is not allowed');
    }

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Accept: 'image/png,image/jpeg,image/webp' },
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new BadGatewayException(
        'Avatar image provider could not be reached',
      );
    }

    if (!response.ok || !response.body) {
      throw new BadGatewayException('Avatar image provider returned an error');
    }

    const contentType = response.headers
      .get('content-type')
      ?.split(';', 1)[0]
      ?.trim()
      .toLowerCase();
    if (
      contentType !== 'image/png' &&
      contentType !== 'image/jpeg' &&
      contentType !== 'image/webp'
    ) {
      throw new BadRequestException(
        'Avatar must be a PNG, JPEG, or WEBP image',
      );
    }

    const reportedLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(reportedLength) && reportedLength > MAX_AVATAR_BYTES) {
      throw new PayloadTooLargeException('Avatar image exceeds 5 MB');
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_AVATAR_BYTES) {
          await reader.cancel();
          throw new PayloadTooLargeException('Avatar image exceeds 5 MB');
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    if (totalBytes === 0) {
      throw new BadRequestException('Avatar image is empty');
    }

    return {
      body: Buffer.concat(chunks, totalBytes),
      contentType,
      extension: EXTENSIONS[contentType],
    };
  }

  private async storeAvatar(
    userId: string,
    avatar: RemoteAvatar,
    storage = this.getStorage(),
  ) {
    const { client, endpoint } = storage;
    const key = this.createKey(userId, avatar.extension);

    try {
      await client.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          Body: avatar.body,
          ContentType: avatar.contentType,
          CacheControl: AVATAR_CACHE_CONTROL,
        }),
      );
    } catch (error) {
      this.logStorageError(
        'Could not store avatar in Neon Object Storage',
        error,
      );
      throw new ServiceUnavailableException(
        'Neon Object Storage could not save the avatar',
      );
    }

    return { imageUrl: this.getPublicUrl(endpoint, key) };
  }

  private createKey(userId: string, extension: string): string {
    const userKey = createHash('sha256').update(userId).digest('hex');
    return `avatars/${userKey}/${randomUUID()}.${extension}`;
  }

  private getPublicUrl(endpoint: string, key: string): string {
    const encodedKey = key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    return `${endpoint.replace(/\/+$/, '')}/${BUCKET}/${encodedKey}`;
  }

  private getStorage(): { client: S3Client; endpoint: string } {
    const config = this.getStorageConfig();
    if (!this.s3Client) {
      this.s3Client = new S3Client({
        region: config.region,
        endpoint: config.endpoint,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
        forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED',
      });
    }
    return { client: this.s3Client, endpoint: config.endpoint };
  }

  private getStorageConfig(): StorageConfig {
    const config = {
      endpoint: process.env.AWS_ENDPOINT_URL_S3?.trim() ?? '',
      region: process.env.AWS_REGION?.trim() ?? '',
      accessKeyId: process.env.AWS_ACCESS_KEY_ID?.trim() ?? '',
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY?.trim() ?? '',
    };
    const missing = [
      ['AWS_ENDPOINT_URL_S3', config.endpoint],
      ['AWS_REGION', config.region],
      ['AWS_ACCESS_KEY_ID', config.accessKeyId],
      ['AWS_SECRET_ACCESS_KEY', config.secretAccessKey],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);

    if (missing.length) {
      throw new ServiceUnavailableException(
        `Neon Object Storage is not configured. Set ${missing.join(', ')}`,
      );
    }

    let endpoint: URL;
    try {
      endpoint = new URL(config.endpoint);
    } catch {
      throw new ServiceUnavailableException(
        'AWS_ENDPOINT_URL_S3 must be a valid URL',
      );
    }
    if (endpoint.protocol !== 'https:' && endpoint.protocol !== 'http:') {
      throw new ServiceUnavailableException(
        'AWS_ENDPOINT_URL_S3 must use HTTP or HTTPS',
      );
    }

    return { ...config, endpoint: endpoint.origin };
  }

  private logStorageError(message: string, error: unknown) {
    this.logger.error(
      message,
      error instanceof Error ? error.stack : undefined,
    );
  }
}
