import { MigrationInterface, QueryRunner } from "typeorm";

export class OrderRefunds1792732252263 implements MigrationInterface {
    name = 'OrderRefunds1792732252263'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "orders" ADD "refundedPaise" integer NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "refundRef" character varying`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "refundedAt" TIMESTAMP WITH TIME ZONE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "refundedAt"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "refundRef"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "refundedPaise"`);
    }

}
