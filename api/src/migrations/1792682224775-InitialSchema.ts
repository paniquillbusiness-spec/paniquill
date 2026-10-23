import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1792682224775 implements MigrationInterface {
    name = 'InitialSchema1792682224775'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "name" character varying NOT NULL, "passwordHash" character varying NOT NULL, "resetTokenHash" character varying, "resetExpiresAt" TIMESTAMP WITH TIME ZONE, "consentAt" TIMESTAMP WITH TIME ZONE, "role" character varying NOT NULL DEFAULT 'user', "trialEndsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "planActiveUntil" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "plans" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "periodDays" integer NOT NULL, "pricePaise" integer NOT NULL, "active" boolean NOT NULL DEFAULT true, "sortOrder" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_3720521a81c7c24fe9b7202ba61" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "plan_orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "planName" character varying NOT NULL, "periodDays" integer NOT NULL, "amountPaise" integer NOT NULL, "status" character varying NOT NULL DEFAULT 'pending', "gatewayOrderId" character varying, "paymentRef" character varying, "paidAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_a77338bf87e337a781456535d44" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "therapist_availability" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "therapistId" uuid NOT NULL, "weekday" integer NOT NULL, "times" text array NOT NULL DEFAULT '{}', CONSTRAINT "UQ_924dd5cf20bd412de6e928991dc" UNIQUE ("therapistId", "weekday"), CONSTRAINT "PK_d95cf4b63c7f341821b19df8add" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "therapist_days_off" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "therapistId" uuid NOT NULL, "date" character varying NOT NULL, CONSTRAINT "UQ_ee23f191acd02065011a3cc1009" UNIQUE ("therapistId", "date"), CONSTRAINT "PK_6ded4cc17adaab18aec0ed6901c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "bookings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "therapistId" uuid NOT NULL, "type" character varying NOT NULL, "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "status" character varying NOT NULL DEFAULT 'pending', "amountPaise" integer NOT NULL DEFAULT '0', "gatewayOrderId" character varying, "paymentRef" character varying, "paidAt" TIMESTAMP WITH TIME ZONE, "refundedPaise" integer NOT NULL DEFAULT '0', "refundRef" character varying, "meetingLink" character varying, "rescheduleCount" integer NOT NULL DEFAULT '0', "remind24Sent" boolean NOT NULL DEFAULT false, "remind1Sent" boolean NOT NULL DEFAULT false, "cancelledAt" TIMESTAMP WITH TIME ZONE, "cancelledBy" character varying, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uniq_active_slot" ON "bookings" ("therapistId", "startsAt") WHERE "status" IN ('pending','confirmed','completed')`);
        await queryRunner.query(`CREATE TABLE "hub_meter_results" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enc" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_6b0f7e1073a542ef88f5cee5dfc" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_0d8461010ccc7808ad8b87b977" ON "hub_meter_results" ("userId") `);
        await queryRunner.query(`CREATE TABLE "hub_prompt_entries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enc" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_f8c27574db3c99b52c310ad08a5" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_b5eadf25af68fad67f64e9cb86" ON "hub_prompt_entries" ("userId") `);
        await queryRunner.query(`CREATE TABLE "hub_mood_entries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enc" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_61f4e0e0db539dd5425076c6261" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_4675d974632924f2ba7ae05d4a" ON "hub_mood_entries" ("userId") `);
        await queryRunner.query(`CREATE TABLE "hub_reminders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enabled" boolean NOT NULL DEFAULT false, "time" character varying NOT NULL DEFAULT '20:00', "timezone" character varying NOT NULL DEFAULT 'Asia/Kolkata', "lastSentOn" character varying, "userId" uuid, CONSTRAINT "PK_5600a1c5fd763d8282abcf8ed54" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_b9ddb0fada5a43ee45313b80fb" ON "hub_reminders" ("userId") `);
        await queryRunner.query(`CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "items" jsonb NOT NULL, "address" jsonb NOT NULL, "totalPaise" integer NOT NULL, "subtotalPaise" integer NOT NULL DEFAULT '0', "discountPaise" integer NOT NULL DEFAULT '0', "gstPaise" integer NOT NULL DEFAULT '0', "couponCode" character varying, "carrier" character varying, "trackingId" character varying, "status" character varying NOT NULL DEFAULT 'pending', "paymentRef" character varying, "gatewayOrderId" character varying, "paidAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "blog_posts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "slug" character varying NOT NULL, "category" character varying NOT NULL DEFAULT 'General', "coverImage" character varying, "coverAlt" character varying, "excerpt" text NOT NULL DEFAULT '', "body" text NOT NULL DEFAULT '', "bodyHtml" text NOT NULL DEFAULT '', "status" character varying NOT NULL DEFAULT 'draft', "publishedAt" TIMESTAMP WITH TIME ZONE, "readMinutes" integer NOT NULL DEFAULT '1', "authorName" character varying NOT NULL DEFAULT 'Paniquill Team', "seoTitle" character varying, "seoDescription" character varying, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_5b2818a2c45c3edb9991b1c7a51" UNIQUE ("slug"), CONSTRAINT "PK_dd2add25eac93daefc93da9d387" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "therapists" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "slug" character varying NOT NULL, "photoUrl" character varying, "photoAlt" character varying, "credentials" character varying NOT NULL DEFAULT '', "yearsExperience" integer, "expertise" text array NOT NULL DEFAULT '{}', "languages" text array NOT NULL DEFAULT '{}', "sessionMode" character varying NOT NULL DEFAULT 'Online', "feePaise" integer, "sessionMinutes" integer, "shortBio" text NOT NULL DEFAULT '', "fullBio" text NOT NULL DEFAULT '', "qualifications" text NOT NULL DEFAULT '', "userId" uuid, "meetingLink" character varying, "discoveryEnabled" boolean NOT NULL DEFAULT true, "active" boolean NOT NULL DEFAULT true, "sortOrder" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_0e1aed65139ebecbff520c9aee6" UNIQUE ("slug"), CONSTRAINT "PK_9d6f686b5fb481d1b9d513f3421" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "settings" ("key" character varying NOT NULL, "value" text NOT NULL, CONSTRAINT "PK_c8639b7626fa94ba8265628f214" PRIMARY KEY ("key"))`);
        await queryRunner.query(`CREATE TABLE "coupons" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying NOT NULL, "percentOff" integer NOT NULL DEFAULT '0', "amountOffPaise" integer NOT NULL DEFAULT '0', "active" boolean NOT NULL DEFAULT true, "maxUses" integer, "used" integer NOT NULL DEFAULT '0', "expiresAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_e025109230e82925843f2a14c48" UNIQUE ("code"), CONSTRAINT "PK_d7ea8864a0150183770f3e9a8cb" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "contact_messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "handled" boolean NOT NULL DEFAULT false, "topic" character varying NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "phone" character varying, "message" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_b74f96eb2edd977ccfba6533293" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "companion_messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "role" character varying NOT NULL, "enc" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_09fc7ff9584c0cf0b22c5ada7ae" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_d11679ab48dbee0e9b60268b28" ON "companion_messages" ("userId") `);
        await queryRunner.query(`CREATE INDEX "IDX_eeda660cd9d0eb6c6a50add820" ON "companion_messages" ("createdAt") `);
        await queryRunner.query(`CREATE TABLE "companion_memories" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "kind" character varying NOT NULL, "enc" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_bec983917ec09dcad749718f528" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_893dd47c5fbaa00b704f7f9041" ON "companion_memories" ("userId") `);
        await queryRunner.query(`CREATE TABLE "companion_safety_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_3f226cb7dd7881efa075bf9c631" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ce09630f96bc4734df50a82c6b" ON "companion_safety_events" ("userId") `);
        await queryRunner.query(`CREATE TABLE "companion_usage" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "month" character varying NOT NULL, "tokens" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_9fe82b3217fc4c9ba187064e3c9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_c0265e2ef78c1c5d411451dd57" ON "companion_usage" ("month") `);
        await queryRunner.query(`CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "slug" character varying NOT NULL, "name" character varying NOT NULL, "tagline" character varying NOT NULL, "description" text NOT NULL, "pricePaise" integer NOT NULL, "mrpPaise" integer NOT NULL, "stock" integer NOT NULL DEFAULT '0', "images" text NOT NULL DEFAULT '', "active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_464f927ae360106b783ed0b4106" UNIQUE ("slug"), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "newsletter_subscribers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'pending', "token" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "confirmedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_0dc48416511f011f7de7b2a8f83" UNIQUE ("email"), CONSTRAINT "PK_38f9333e9961b2fdb589128d19b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "plan_orders" ADD CONSTRAINT "FK_55ef3e220a637d86994e3d84111" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookings" ADD CONSTRAINT "FK_38a69a58a323647f2e75eb994de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "hub_meter_results" ADD CONSTRAINT "FK_0d8461010ccc7808ad8b87b9775" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "hub_prompt_entries" ADD CONSTRAINT "FK_b5eadf25af68fad67f64e9cb862" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "hub_mood_entries" ADD CONSTRAINT "FK_4675d974632924f2ba7ae05d4aa" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "hub_reminders" ADD CONSTRAINT "FK_b9ddb0fada5a43ee45313b80fb0" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "companion_messages" ADD CONSTRAINT "FK_d11679ab48dbee0e9b60268b281" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "companion_memories" ADD CONSTRAINT "FK_893dd47c5fbaa00b704f7f90410" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "companion_safety_events" ADD CONSTRAINT "FK_ce09630f96bc4734df50a82c6bb" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "companion_safety_events" DROP CONSTRAINT "FK_ce09630f96bc4734df50a82c6bb"`);
        await queryRunner.query(`ALTER TABLE "companion_memories" DROP CONSTRAINT "FK_893dd47c5fbaa00b704f7f90410"`);
        await queryRunner.query(`ALTER TABLE "companion_messages" DROP CONSTRAINT "FK_d11679ab48dbee0e9b60268b281"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1"`);
        await queryRunner.query(`ALTER TABLE "hub_reminders" DROP CONSTRAINT "FK_b9ddb0fada5a43ee45313b80fb0"`);
        await queryRunner.query(`ALTER TABLE "hub_mood_entries" DROP CONSTRAINT "FK_4675d974632924f2ba7ae05d4aa"`);
        await queryRunner.query(`ALTER TABLE "hub_prompt_entries" DROP CONSTRAINT "FK_b5eadf25af68fad67f64e9cb862"`);
        await queryRunner.query(`ALTER TABLE "hub_meter_results" DROP CONSTRAINT "FK_0d8461010ccc7808ad8b87b9775"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_38a69a58a323647f2e75eb994de"`);
        await queryRunner.query(`ALTER TABLE "plan_orders" DROP CONSTRAINT "FK_55ef3e220a637d86994e3d84111"`);
        await queryRunner.query(`DROP TABLE "newsletter_subscribers"`);
        await queryRunner.query(`DROP TABLE "products"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_c0265e2ef78c1c5d411451dd57"`);
        await queryRunner.query(`DROP TABLE "companion_usage"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ce09630f96bc4734df50a82c6b"`);
        await queryRunner.query(`DROP TABLE "companion_safety_events"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_893dd47c5fbaa00b704f7f9041"`);
        await queryRunner.query(`DROP TABLE "companion_memories"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_eeda660cd9d0eb6c6a50add820"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d11679ab48dbee0e9b60268b28"`);
        await queryRunner.query(`DROP TABLE "companion_messages"`);
        await queryRunner.query(`DROP TABLE "contact_messages"`);
        await queryRunner.query(`DROP TABLE "coupons"`);
        await queryRunner.query(`DROP TABLE "settings"`);
        await queryRunner.query(`DROP TABLE "therapists"`);
        await queryRunner.query(`DROP TABLE "blog_posts"`);
        await queryRunner.query(`DROP TABLE "orders"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b9ddb0fada5a43ee45313b80fb"`);
        await queryRunner.query(`DROP TABLE "hub_reminders"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_4675d974632924f2ba7ae05d4a"`);
        await queryRunner.query(`DROP TABLE "hub_mood_entries"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b5eadf25af68fad67f64e9cb86"`);
        await queryRunner.query(`DROP TABLE "hub_prompt_entries"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_0d8461010ccc7808ad8b87b977"`);
        await queryRunner.query(`DROP TABLE "hub_meter_results"`);
        await queryRunner.query(`DROP INDEX "public"."uniq_active_slot"`);
        await queryRunner.query(`DROP TABLE "bookings"`);
        await queryRunner.query(`DROP TABLE "therapist_days_off"`);
        await queryRunner.query(`DROP TABLE "therapist_availability"`);
        await queryRunner.query(`DROP TABLE "plan_orders"`);
        await queryRunner.query(`DROP TABLE "plans"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
