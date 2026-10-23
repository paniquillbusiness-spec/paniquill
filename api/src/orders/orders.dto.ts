import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderLineDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) @Max(20) qty: number;
}

export class AddressDto {
  @IsString() @Length(2, 80) name: string;
  @IsString() @Matches(/^[0-9+\s-]{10,15}$/, { message: 'Enter a valid phone number' }) phone: string;
  @IsString() @Length(3, 200) line1: string;
  @IsString() @Length(2, 80) city: string;
  @IsString() @Length(2, 80) state: string;
  @IsString() @Matches(/^[1-9][0-9]{5}$/, { message: 'Enter a valid 6-digit pincode' }) pincode: string;
}

export class CreateOrderDto {
  @IsOptional() @IsString() @Length(3, 30) couponCode?: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20)
  @ValidateNested({ each: true }) @Type(() => OrderLineDto)
  items: OrderLineDto[];

  @ValidateNested() @Type(() => AddressDto)
  address: AddressDto;
}
