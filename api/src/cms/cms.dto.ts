import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';

const IMG = /^(https?:\/\/|\/)[^\s"'<>]*$/; // an https link or a path on this site (uploads)

export class TherapistDto {
  @IsString() @Length(2, 80) name: string;
  @IsOptional() @Matches(/^[a-z0-9-]+$/) @MaxLength(80) slug?: string;
  @IsOptional() @Matches(IMG) photoUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(160) photoAlt?: string | null;
  @IsOptional() @IsString() @MaxLength(200) credentials?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(70) yearsExperience?: number | null;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) @MaxLength(40, { each: true }) expertise?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) @MaxLength(40, { each: true }) languages?: string[];
  @IsOptional() @IsString() @MaxLength(40) sessionMode?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000) feePaise?: number | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(10) @Max(240) sessionMinutes?: number | null;
  @IsOptional() @IsString() @MaxLength(600) shortBio?: string;
  @IsOptional() @IsString() @MaxLength(8000) fullBio?: string;
  @IsOptional() @IsString() @MaxLength(4000) qualifications?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
}

export class BlogDto {
  @IsString() @Length(3, 160) title: string;
  @IsOptional() @Matches(/^[a-z0-9-]+$/) @MaxLength(80) slug?: string;
  @IsOptional() @IsString() @MaxLength(60) category?: string;
  @IsOptional() @Matches(IMG) coverImage?: string | null;
  @IsOptional() @IsString() @MaxLength(160) coverAlt?: string | null;
  @IsOptional() @IsString() @MaxLength(400) excerpt?: string;
  @IsOptional() @IsString() @MaxLength(60_000) body?: string;
  @IsOptional() @IsIn(['draft', 'published']) status?: 'draft' | 'published';
  @IsOptional() @IsDateString() publishedAt?: string | null;
  @IsOptional() @IsString() @MaxLength(80) authorName?: string;
  @IsOptional() @IsString() @MaxLength(70) seoTitle?: string | null;
  @IsOptional() @IsString() @MaxLength(170) seoDescription?: string | null;
}

export class ReorderDto {
  @IsArray() @ArrayMaxSize(200) @IsString({ each: true }) ids: string[];
}
