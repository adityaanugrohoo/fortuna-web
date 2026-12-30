CREATE TABLE `industries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`items` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer
);
--> statement-breakpoint
-- Isi awal dari referensi/index.html. Selanjutnya diubah lewat admin.
INSERT INTO industries (name, items, sort) VALUES
('Pabrik', '["Overhead crane","Forklift","Genset","Tanur","Mesin produksi","Instalasi listrik"]', 1),
('Proyek konstruksi', '["Tower crane","Mobile crane","Excavator","Bulldozer","Genset"]', 2),
('Gudang dan logistik', '["Forklift","Hoist","Jib crane","Instalasi listrik"]', 3),
('Pelabuhan', '["Mobile crane","Gantry crane","Truck crane","Wheel loader"]', 4),
('Gedung bertingkat', '["Gondola","Genset","Instalasi listrik","Penyalur petir"]', 5);
