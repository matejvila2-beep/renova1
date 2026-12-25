CREATE INDEX IF NOT EXISTS notifications_project_id_idx
  ON public.notifications (project_id);
CREATE INDEX IF NOT EXISTS price_source_checks_source_id_idx
  ON public.price_source_checks (source_id);
CREATE INDEX IF NOT EXISTS project_expenses_created_by_idx
  ON public.project_expenses (created_by);
CREATE INDEX IF NOT EXISTS project_tasks_created_by_idx
  ON public.project_tasks (created_by);
CREATE INDEX IF NOT EXISTS quote_line_items_quote_id_idx
  ON public.quote_line_items (quote_id);
