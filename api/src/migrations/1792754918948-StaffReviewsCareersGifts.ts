import { MigrationInterface, QueryRunner } from "typeorm";

export class StaffReviewsCareersGifts1792754918948 implements MigrationInterface {
    name = 'StaffReviewsCareersGifts1792754918948'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "hub_prompts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "category" character varying(40) NOT NULL, "text" character varying(400) NOT NULL, "status" character varying NOT NULL DEFAULT 'draft', "sortOrder" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_14116ee30ddffa12694d35ea3c8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_f284dc02303d2a98ebb4ea77d6" ON "hub_prompts" ("category") `);
        await queryRunner.query(`CREATE INDEX "IDX_ae964199c28250ba75cbe10fb7" ON "hub_prompts" ("status") `);
        await queryRunner.query(`CREATE TABLE "reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "productId" uuid NOT NULL, "orderId" uuid NOT NULL, "rating" integer NOT NULL, "text" text NOT NULL, "displayName" character varying(120) NOT NULL, "status" character varying NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "reviewedAt" TIMESTAMP WITH TIME ZONE, "userId" uuid, CONSTRAINT "UQ_9007ffba411fd471dfe233dabfb" UNIQUE ("userId", "productId"), CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_a6b3c434392f5d10ec17104366" ON "reviews" ("productId") `);
        await queryRunner.query(`CREATE INDEX "IDX_7b06c23cf52ca8aea0dcaf0ee2" ON "reviews" ("status") `);
        await queryRunner.query(`CREATE TABLE "job_roles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(120) NOT NULL, "team" character varying(80) NOT NULL DEFAULT '', "location" character varying(80) NOT NULL DEFAULT '', "type" character varying(60) NOT NULL DEFAULT '', "description" text NOT NULL DEFAULT '', "active" boolean NOT NULL DEFAULT true, "sortOrder" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2010ead772199469bfe54ea513b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "job_applications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "roleId" uuid, "roleTitle" character varying(120) NOT NULL, "name" character varying(80) NOT NULL, "email" character varying(160) NOT NULL, "link" character varying(300), "note" text NOT NULL, "handled" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c56a5e86707d0f0df18fa111280" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "audit_log" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "actorId" character varying, "actorEmail" character varying NOT NULL, "actorRole" character varying NOT NULL, "method" character varying(8) NOT NULL, "path" character varying(300) NOT NULL, "status" integer NOT NULL, CONSTRAINT "PK_07fefa57f7f5ab8fc3f52b3ed0b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ba27cef5b8b2b1a756e06ebcc5" ON "audit_log" ("at") `);
        await queryRunner.query(`ALTER TABLE "users" ADD "staffRole" character varying`);
        await queryRunner.query(`ALTER TABLE "users" ADD "totpSecretEnc" text`);
        await queryRunner.query(`ALTER TABLE "users" ADD "totpEnabled" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "users" ADD "backupCodeHashes" jsonb`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "gift" jsonb`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "deliveredAt" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "reviews" ADD CONSTRAINT "FK_7ed5659e7139fc8bc039198cc1f" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "reviews" DROP CONSTRAINT "FK_7ed5659e7139fc8bc039198cc1f"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "deliveredAt"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "gift"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "backupCodeHashes"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "totpEnabled"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "totpSecretEnc"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "staffRole"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ba27cef5b8b2b1a756e06ebcc5"`);
        await queryRunner.query(`DROP TABLE "audit_log"`);
        await queryRunner.query(`DROP TABLE "job_applications"`);
        await queryRunner.query(`DROP TABLE "job_roles"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7b06c23cf52ca8aea0dcaf0ee2"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_a6b3c434392f5d10ec17104366"`);
        await queryRunner.query(`DROP TABLE "reviews"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ae964199c28250ba75cbe10fb7"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f284dc02303d2a98ebb4ea77d6"`);
        await queryRunner.query(`DROP TABLE "hub_prompts"`);
    }

}
