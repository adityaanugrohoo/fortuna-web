ALTER TABLE `quote_requests` ADD `items` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
-- Permintaan lama hanya mengenal satu jenis alat. Kolom equipment dan units tidak diubah.
UPDATE quote_requests SET items = json_array(json_object('alat', equipment, 'unit', units)) WHERE items = '[]';
