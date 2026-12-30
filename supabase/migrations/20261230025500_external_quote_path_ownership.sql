-- Local release candidate. Apply only after explicit approval and a fresh read-only count.
-- Existing external_quotes rows must be inventoried and any violations reviewed, not deleted.
-- Current application writes owner_uuid/project_uuid/sanitized_filename.
BEGIN;
ALTER TABLE public.external_quotes
  ADD CONSTRAINT external_quotes_owner_project_file_path
  CHECK (
    file_path IS NOT NULL
    AND client_id IS NOT NULL
    AND project_id IS NOT NULL
    AND cardinality(string_to_array(file_path, '/')) = 3
    AND split_part(file_path, '/', 1) = client_id::text
    AND split_part(file_path, '/', 2) = project_id::text
    AND split_part(file_path, '/', 3) NOT IN ('', '.', '..')
    AND position(chr(92) IN split_part(file_path, '/', 3)) = 0
    AND position('%' IN split_part(file_path, '/', 3)) = 0
  ) NOT VALID;
-- Fail transaction if any pre-existing incompatible record exists. Do not convert or delete records.
ALTER TABLE public.external_quotes VALIDATE CONSTRAINT external_quotes_owner_project_file_path;
COMMIT;
