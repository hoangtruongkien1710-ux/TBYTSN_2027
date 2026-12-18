CREATE TABLE "dang_nhap_sai" (
	"id" serial PRIMARY KEY NOT NULL,
	"khoa_dang_nhap" text NOT NULL,
	"thoi_gian" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "de_nghi_sua" (
	"id" serial PRIMARY KEY NOT NULL,
	"so_phieu" text,
	"thiet_bi_id" integer NOT NULL,
	"khoa_id" integer NOT NULL,
	"tinh_trang_hong" text,
	"muc_do_uu_tien" text,
	"nguoi_yeu_cau" text,
	"sdt_nguoi_yeu_cau" text,
	"ngay_de_nghi" date NOT NULL,
	"tinh_trang_khao_sat" text,
	"phuong_an" text,
	"don_vi_sua_chua" text,
	"ngay_bat_dau_sua" date,
	"ngay_hoan_thanh" date,
	"tien_do" text DEFAULT 'Mới tạo' NOT NULL,
	"tinh_trang_cuoi" text,
	"bao_hanh_sau_sua" text,
	"ngay_bh_sau_sua" date,
	"ngay_het_bh_sau_sua" date,
	"noi_dung_sua" text,
	"chi_phi" numeric(15, 0),
	"ghi_chu" text,
	"nguoi_tao_id" integer,
	"nguoi_cap_nhat_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "de_nghi_sua_so_phieu_unique" UNIQUE("so_phieu")
);
--> statement-breakpoint
CREATE TABLE "ho_so_kiem_dinh" (
	"id" serial PRIMARY KEY NOT NULL,
	"thiet_bi_id" integer NOT NULL,
	"tan_suat" text,
	"lan_kd" integer,
	"ngay_kd" date NOT NULL,
	"ket_qua" text NOT NULL,
	"link_giay_kd" text,
	"nam_kd" integer,
	"ngay_kd_tiep" date,
	"don_vi_kd" text,
	"ghi_chu" text,
	"nguoi_cap_nhat_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "khoa" (
	"id" serial PRIMARY KEY NOT NULL,
	"ma_khoa" text NOT NULL,
	"ten_khoa" text NOT NULL,
	"trang_thai" text DEFAULT 'Hoạt động' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "khoa_ma_khoa_unique" UNIQUE("ma_khoa"),
	CONSTRAINT "khoa_ten_khoa_unique" UNIQUE("ten_khoa")
);
--> statement-breakpoint
CREATE TABLE "nhat_ky" (
	"id" serial PRIMARY KEY NOT NULL,
	"thoi_gian" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" integer,
	"username" text,
	"vai_tro" text,
	"hanh_dong" text NOT NULL,
	"doi_tuong" text,
	"doi_tuong_id" text,
	"noi_dung" text,
	"du_lieu_cu" jsonb,
	"du_lieu_moi" jsonb
);
--> statement-breakpoint
CREATE TABLE "thiet_bi" (
	"id" serial PRIMARY KEY NOT NULL,
	"ma_tb" text NOT NULL,
	"ten_tb" text NOT NULL,
	"khoa_id" integer NOT NULL,
	"nhom" text,
	"model" text,
	"serial" text,
	"hang_sx" text,
	"nuoc_sx" text,
	"nam_sx" integer,
	"ngay_su_dung" date,
	"tinh_trang" text DEFAULT 'Hoạt động bình thường' NOT NULL,
	"tinh_trang_bh" text,
	"ngay_bh" date,
	"ngay_het_bh" date,
	"don_vi_bh" text,
	"loai_kd" text DEFAULT 'Không cần kiểm định' NOT NULL,
	"ngay_kd_cuoi" date,
	"ket_qua_kd" text,
	"ngay_kd_tiep" date,
	"nguon_goc_tb" text DEFAULT 'Chưa xác định' NOT NULL,
	"gia_tri" numeric(15, 0),
	"nguon_von" text,
	"ghi_chu" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "thiet_bi_ma_tb_unique" UNIQUE("ma_tb")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"ho_ten" text,
	"khoa_id" integer,
	"ten_khoa" text NOT NULL,
	"vai_tro" text DEFAULT 'don_vi_su_dung' NOT NULL,
	"trang_thai" text DEFAULT 'Hoạt động' NOT NULL,
	"phai_doi_mk" boolean DEFAULT false NOT NULL,
	"last_login" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "de_nghi_sua" ADD CONSTRAINT "de_nghi_sua_thiet_bi_id_thiet_bi_id_fk" FOREIGN KEY ("thiet_bi_id") REFERENCES "public"."thiet_bi"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "de_nghi_sua" ADD CONSTRAINT "de_nghi_sua_khoa_id_khoa_id_fk" FOREIGN KEY ("khoa_id") REFERENCES "public"."khoa"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "de_nghi_sua" ADD CONSTRAINT "de_nghi_sua_nguoi_tao_id_users_id_fk" FOREIGN KEY ("nguoi_tao_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "de_nghi_sua" ADD CONSTRAINT "de_nghi_sua_nguoi_cap_nhat_id_users_id_fk" FOREIGN KEY ("nguoi_cap_nhat_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ho_so_kiem_dinh" ADD CONSTRAINT "ho_so_kiem_dinh_thiet_bi_id_thiet_bi_id_fk" FOREIGN KEY ("thiet_bi_id") REFERENCES "public"."thiet_bi"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ho_so_kiem_dinh" ADD CONSTRAINT "ho_so_kiem_dinh_nguoi_cap_nhat_id_users_id_fk" FOREIGN KEY ("nguoi_cap_nhat_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "thiet_bi" ADD CONSTRAINT "thiet_bi_khoa_id_khoa_id_fk" FOREIGN KEY ("khoa_id") REFERENCES "public"."khoa"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_khoa_id_khoa_id_fk" FOREIGN KEY ("khoa_id") REFERENCES "public"."khoa"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dns_sai_idx" ON "dang_nhap_sai" USING btree ("khoa_dang_nhap","thoi_gian");--> statement-breakpoint
CREATE INDEX "dns_thiet_bi_idx" ON "de_nghi_sua" USING btree ("thiet_bi_id");--> statement-breakpoint
CREATE INDEX "dns_khoa_idx" ON "de_nghi_sua" USING btree ("khoa_id");--> statement-breakpoint
CREATE INDEX "dns_tien_do_idx" ON "de_nghi_sua" USING btree ("tien_do");--> statement-breakpoint
CREATE INDEX "hskd_thiet_bi_idx" ON "ho_so_kiem_dinh" USING btree ("thiet_bi_id","ngay_kd");--> statement-breakpoint
CREATE INDEX "nhat_ky_thoi_gian_idx" ON "nhat_ky" USING btree ("thoi_gian");--> statement-breakpoint
CREATE INDEX "thiet_bi_khoa_idx" ON "thiet_bi" USING btree ("khoa_id");--> statement-breakpoint
CREATE INDEX "thiet_bi_tinh_trang_idx" ON "thiet_bi" USING btree ("tinh_trang");--> statement-breakpoint
CREATE INDEX "thiet_bi_kd_tiep_idx" ON "thiet_bi" USING btree ("ngay_kd_tiep");--> statement-breakpoint
CREATE INDEX "thiet_bi_het_bh_idx" ON "thiet_bi" USING btree ("ngay_het_bh");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_uq" ON "users" USING btree ("username");