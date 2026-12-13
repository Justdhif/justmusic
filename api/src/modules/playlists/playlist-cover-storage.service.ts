import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { playlistCoverUploadUrlSchema } from './playlists.dto.js';

const BUCKET = 'playlist-covers';
const UPLOAD_URL_EXPIRY_SECONDS = 300;
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

type UploadInput = z.infer<typeof playlistCoverUploadUrlSchema>;

interface StorageConfig {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}

@Injectable()
export class PlaylistCoverStorageService {
  private readonly logger = new Logger(PlaylistCoverStorageService.name);
  private s3Client: S3Client | null = null;

  async createUploadUrl(userId: string, input: UploadInput) {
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
          CacheControl: CACHE_CONTROL,
        }),
        { expiresIn: UPLOAD_URL_EXPIRY_SECONDS },
      );
      return { uploadUrl, imageUrl: this.getPublicUrl(endpoint, key) };
    } catch (error) {
      this.logStorageError('Could not create playlist cover upload URL', error);
      throw new ServiceUnavailableException(
        'Object storage could not prepare the playlist cover upload',
      );
    }
  }

  isOwnedImageUrl(userId: string, imageUrl: string): boolean {
    const { endpoint } = this.getStorage();
    const key = this.getOwnedKey(userId, imageUrl, endpoint);
    return key !== null;
  }

  async deleteOwnedImage(userId: string, imageUrl: string): Promise<void> {
    const { client, endpoint } = this.getStorage();
    const key = this.getOwnedKey(userId, imageUrl, endpoint);
    if (!key) return;

    try {
      await client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
    } catch (error) {
      this.logStorageError('Could not delete playlist cover from storage', error);
      throw new ServiceUnavailableException(
        'Object storage could not remove the previous playlist cover',
      );
    }
  }

  private createKey(userId: string, extension: string): string {
    const userKey = createHash('sha256').update(userId).digest('hex');
    return `playlists/${userKey}/${randomUUID()}.${extension}`;
  }

  private getOwnedKey(
    userId: string,
    imageUrl: string,
    endpoint: string,
  ): string | null {
    let url: URL;
    try {
      url = new URL(imageUrl);
    } catch {
      return null;
    }
    if (url.origin !== endpoint || url.username || url.password) return null;

    let path: string;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      return null;
    }
    const userKey = createHash('sha256').update(userId).digest('hex');
    const match = new RegExp(
      `^/${BUCKET}/playlists/${userKey}/([0-9a-f-]{36}\\.(?:jpg|png|webp))$`,
    ).exec(path);
    return match ? path.slice(`/${BUCKET}/`.length) : null;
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
        `Object storage is not configured. Set ${missing.join(', ')}`,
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
