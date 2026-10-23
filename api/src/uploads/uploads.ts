import { BadRequestException, Controller, Module, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomBytes } from 'crypto';
import { mkdirSync, writeFileSync } from 'fs';
import { memoryStorage } from 'multer';
import { join } from 'path';
import { JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';

export const UPLOADS_DIR = process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads');

/** Identifies the real file type from its first bytes, so a renamed .exe can never be uploaded as an "image". */
function sniff(b: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (b.length > 12 && b.subarray(0, 3).toString() === 'GIF') return 'gif';
  return null;
}

@Controller('admin/upload')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'therapist')
@RequirePerm('content')
export class UploadsController {
  @Post()
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } }))
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Choose an image to upload');
    const ext = sniff(file.buffer);
    if (!ext) throw new BadRequestException('Only JPG, PNG, WebP or GIF images up to 4 MB are allowed');
    mkdirSync(UPLOADS_DIR, { recursive: true });
    const name = `${randomBytes(12).toString('hex')}.${ext}`;
    writeFileSync(join(UPLOADS_DIR, name), file.buffer);
    return { url: `/uploads/${name}` };
  }
}

@Module({ controllers: [UploadsController] })
export class UploadsModule {}
