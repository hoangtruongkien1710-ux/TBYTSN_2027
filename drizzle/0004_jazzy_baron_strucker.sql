CREATE TABLE "lich_su_thiet_bi" (
	"id" serial PRIMARY KEY NOT NULL,
	"thiet_bi_id" integer NOT NULL,
	"loai" text NOT NULL,
	"ngay" date NOT NULL,
	"tu_khoa_id" integer,
	"den_khoa_id" integer NOT NULL,
	"ly_do" text,
	"nguoi_id" integer,
	"nguoi" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lich_su_thiet_bi" ADD CONSTRAINT "lich_su_thiet_bi_thiet_bi_id_thiet_bi_id_fk" FOREIGN KEY ("thiet_bi_id") REFERENCES "public"."thiet_bi"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lich_su_thiet_bi" ADD CONSTRAINT "lich_su_thiet_bi_tu_khoa_id_khoa_id_fk" FOREIGN KEY ("tu_khoa_id") REFERENCES "public"."khoa"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lich_su_thiet_bi" ADD CONSTRAINT "lich_su_thiet_bi_den_khoa_id_khoa_id_fk" FOREIGN KEY ("den_khoa_id") REFERENCES "public"."khoa"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lich_su_tb_idx" ON "lich_su_thiet_bi" USING btree ("thiet_bi_id","ngay");
--> statement-breakpoint
INSERT INTO "lich_su_thiet_bi" ("thiet_bi_id", "loai", "ngay", "tu_khoa_id", "den_khoa_id", "ly_do", "nguoi")
SELECT "id", 'Tiếp nhận', COALESCE("ngay_su_dung", "created_at"::date), NULL, "khoa_id", 'Dữ liệu ban đầu', 'hệ thống' FROM "thiet_bi";
