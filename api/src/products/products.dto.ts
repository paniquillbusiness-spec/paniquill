import { IsArray, IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpsertProductDto {
  @IsString() slug: string;
  @IsString() name: string;
  @IsString() tagline: string;
  @IsString() description: string;
  @IsInt() @Min(0) pricePaise: number;
  @IsInt() @Min(0) mrpPaise: number;
  @IsInt() @Min(0) stock: number;
  @IsOptional() @IsArray() @IsString({ each: true }) images?: string[];
  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateProductDto {
  @IsOptional() @IsString() slug?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() tagline?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(0) pricePaise?: number;
  @IsOptional() @IsInt() @Min(0) mrpPaise?: number;
  @IsOptional() @IsInt() @Min(0) stock?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) images?: string[];
  @IsOptional() @IsBoolean() active?: boolean;
}
