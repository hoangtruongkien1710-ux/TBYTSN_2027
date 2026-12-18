ALTER TABLE "de_nghi_sua" ADD COLUMN "thong_tin_them" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "ho_so_kiem_dinh" ADD COLUMN "thong_tin_them" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "truong_tuy_chinh" ADD COLUMN "doi_tuong" text DEFAULT 'thiet_bi' NOT NULL;--> statement-breakpoint
ALTER TABLE "truong_tuy_chinh" ADD COLUMN "giai_doan" text;