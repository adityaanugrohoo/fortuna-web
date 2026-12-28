ALTER TABLE `settings` ADD `vision` text;--> statement-breakpoint
ALTER TABLE `settings` ADD `missions` text;--> statement-breakpoint
-- Visi dan misi dari halaman About website lama.
UPDATE settings SET
  vision = 'Menjadi mitra terpercaya nasional dalam penyediaan jasa sertifikasi dan inspeksi K3 yang berstandar tinggi untuk mendukung operasional industri yang aman dan produktif.',
  missions = '["Menyediakan layanan sertifikasi dan riksa uji yang komprehensif, akurat, dan diakui secara hukum.","Memastikan kepatuhan klien terhadap undang-undang ketenagakerjaan dan standar K3 nasional untuk semua kategori peralatan.","Memberikan solusi satu atap untuk kebutuhan sertifikasi alat dengan jangkauan di seluruh Indonesia.","Meningkatkan budaya keselamatan dan keandalan aset melalui layanan profesional dan edukasi."]'
WHERE id = 1;
