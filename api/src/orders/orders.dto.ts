import { Type } from 'class-transformer';
import { COUNTRY_CODES } from '../common/countries';
import {
  ArrayMaxSize,
  IsBoolean,
  IsIn,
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
  @IsString() @Matches(/^[A-Za-z0-9 -]{2,10}$/, { message: 'Enter a valid pincode / postcode' }) pincode: string;
  /** Country code, India (IN) when not given. Must be switched on in Admin > Settings. */
  @IsOptional() @IsIn(COUNTRY_CODES) country?: string;
}

/** Gift options (Care in a Box): a note, a different delivery address, and no prices on the packing slip. */
export class GiftDto {
  @IsOptional() @IsString() @Length(0, 300) message?: string;
  @IsOptional() @ValidateNested() @Type(() => AddressDto) recipient?: AddressDto;
  @IsOptional() @IsBoolean() hidePrices?: boolean;
}

export class CreateOrderDto {
  @IsOptional() @ValidateNested() @Type(() => GiftDto) gift?: GiftDto;

  @IsOptional() @IsString() @Length(3, 30) couponCode?: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20)
  @ValidateNested({ each: true }) @Type(() => OrderLineDto)
  items: OrderLineDto[];

  @ValidateNested() @Type(() => AddressDto)
  address: AddressDto;
}
