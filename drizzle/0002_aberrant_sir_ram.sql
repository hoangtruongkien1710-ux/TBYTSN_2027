CREATE TABLE "gia_tri_danh_muc" (
	"id" serial PRIMARY KEY NOT NULL,
	"danh_muc" text NOT NULL,
	"gia_tri" text NOT NULL,
	"mau" text,
	"thu_tu" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "truong_tuy_chinh" (
	"id" serial PRIMARY KEY NOT NULL,
	"ma" text NOT NULL,
	"nhan" text NOT NULL,
	"kieu" text NOT NULL,
	"lua_chon" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"bat_buoc" boolean DEFAULT false NOT NULL,
	"hien_mac_dinh" boolean DEFAULT true NOT NULL,
	"hoat_dong" boolean DEFAULT true NOT NULL,
	"thu_tu" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "truong_tuy_chinh_ma_unique" UNIQUE("ma")
);
--> statement-breakpoint
ALTER TABLE "thiet_bi" ADD COLUMN "thong_tin_them" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "gtdm_uq" ON "gia_tri_danh_muc" USING btree ("danh_muc","gia_tri");