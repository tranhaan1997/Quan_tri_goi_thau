/**
 * Lưu tệp đính kèm (PLAN §7.9): MinIO/S3 khi có S3_ENDPOINT (production), ổ đĩa FILES_DIR khi dev.
 * Mọi thao tác tệp CHỈ qua StorageProvider (Phụ lục D #13).
 */
import { Injectable, Logger } from '@nestjs/common';
import fs from 'node:fs/promises';
import path from 'node:path';
import { CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

export interface StorageProvider {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

class DiskStorage implements StorageProvider {
  constructor(private readonly root: string) {}
  private full(key: string) {
    const target = path.resolve(this.root, key);
    if (!target.startsWith(path.resolve(this.root))) throw new Error('Khóa tệp không hợp lệ');
    return target;
  }
  async put(key: string, body: Buffer) {
    const target = this.full(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, body);
  }
  get(key: string) {
    return fs.readFile(this.full(key));
  }
  async remove(key: string) {
    await fs.rm(this.full(key), { force: true });
  }
}

class S3Storage implements StorageProvider {
  private readonly client: S3Client;
  private ready: Promise<void> | null = null;
  constructor(endpoint: string, private readonly bucket: string) {
    this.client = new S3Client({
      endpoint,
      region: 'us-east-1',
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? '', secretAccessKey: process.env.S3_SECRET_KEY ?? '' },
    });
  }
  private ensure() {
    this.ready ??= this.client
      .send(new HeadBucketCommand({ Bucket: this.bucket }))
      .then(() => undefined)
      .catch(async () => {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket })).catch(() => undefined);
      });
    return this.ready;
  }
  async put(key: string, body: Buffer, contentType: string) {
    await this.ensure();
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }
  async get(key: string) {
    const out = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await out.Body!.transformToByteArray());
  }
  async remove(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

@Injectable()
export class StorageService implements StorageProvider {
  private readonly log = new Logger('Storage');
  private readonly impl: StorageProvider;
  constructor() {
    const endpoint = process.env.S3_ENDPOINT?.trim();
    if (endpoint) {
      this.impl = new S3Storage(endpoint, process.env.S3_BUCKET || 'goithau-files');
      this.log.log(`Lưu tệp trên MinIO/S3 ${endpoint}`);
    } else {
      const dir = path.resolve(process.env.FILES_DIR || 'storage/files');
      this.impl = new DiskStorage(dir);
    }
  }
  put(key: string, body: Buffer, contentType: string) {
    return this.impl.put(key, body, contentType);
  }
  get(key: string) {
    return this.impl.get(key);
  }
  remove(key: string) {
    return this.impl.remove(key);
  }
}
