-- =============================================================================
-- MIGRACIÓN NO DESTRUCTIVA: ACTUALIZACIÓN DE quotations Y quotation_items
-- Ajustada exactamente al schema actual reportado por el usuario:
--   - Ya existen en quotations: trm_usd, trm_eur, monedas_mostrar (text[]), totales_normalizados (jsonb)
--   - Ya existe en quotation_items: moneda (text)
--   - Faltan en quotations: tipo_embarque, via, status, updated_by
-- =============================================================================

-- 1. Agregar columnas faltantes en public.quotations
ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS tipo_embarque text,
  ADD COLUMN IF NOT EXISTS via text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- 2. Constraints CHECK idempotentes en quotations
ALTER TABLE public.quotations DROP CONSTRAINT IF EXISTS quotations_tipo_embarque_check;
ALTER TABLE public.quotations ADD CONSTRAINT quotations_tipo_embarque_check
  CHECK (tipo_embarque IN ('EXPORTACION', 'IMPORTACION', 'NACIONAL') OR tipo_embarque IS NULL);

ALTER TABLE public.quotations DROP CONSTRAINT IF EXISTS quotations_via_check;
ALTER TABLE public.quotations ADD CONSTRAINT quotations_via_check
  CHECK (via IN ('MARITIMO', 'AEREO', 'TERRESTRE') OR via IS NULL);

ALTER TABLE public.quotations DROP CONSTRAINT IF EXISTS quotations_status_check;
ALTER TABLE public.quotations ADD CONSTRAINT quotations_status_check
  CHECK (status IN ('active', 'inactive'));

ALTER TABLE public.quotations ALTER COLUMN estado SET DEFAULT 'borrador';

-- 3. Asegurar ON DELETE CASCADE en quotation_items -> quotations
ALTER TABLE public.quotation_items
  DROP CONSTRAINT IF EXISTS quotation_items_quotation_id_fkey;

ALTER TABLE public.quotation_items
  ADD CONSTRAINT quotation_items_quotation_id_fkey
  FOREIGN KEY (quotation_id)
  REFERENCES public.quotations(id)
  ON DELETE CASCADE;

-- 4. Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_quotations_tipo_embarque ON public.quotations(tipo_embarque);
CREATE INDEX IF NOT EXISTS idx_quotations_via ON public.quotations(via);
CREATE INDEX IF NOT EXISTS idx_quotations_status ON public.quotations(status);
CREATE INDEX IF NOT EXISTS idx_quotations_fecha ON public.quotations(fecha DESC);
CREATE INDEX IF NOT EXISTS idx_quotation_items_quotation_id ON public.quotation_items(quotation_id);

-- 5. Trigger seguro de auditoría en quotations
CREATE OR REPLACE FUNCTION public.handle_quotations_audit()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  IF auth.uid() IS NOT NULL THEN
    NEW.updated_by = auth.uid();
    IF TG_OP = 'INSERT' AND NEW.created_by IS NULL THEN
      NEW.created_by = auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_quotations_audit ON public.quotations;
CREATE TRIGGER trg_quotations_audit
BEFORE INSERT OR UPDATE ON public.quotations
FOR EACH ROW EXECUTE FUNCTION public.handle_quotations_audit();

-- 6. Habilitar RLS y políticas para operadores internos activos
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Operadores internos gestionan cotizaciones" ON public.quotations;
CREATE POLICY "Operadores internos gestionan cotizaciones"
ON public.quotations
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_internal = true
      AND (status IS NULL OR status = 'active')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_internal = true
      AND (status IS NULL OR status = 'active')
  )
);

DROP POLICY IF EXISTS "Operadores internos gestionan items cotizacion" ON public.quotation_items;
CREATE POLICY "Operadores internos gestionan items cotizacion"
ON public.quotation_items
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_internal = true
      AND (status IS NULL OR status = 'active')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_internal = true
      AND (status IS NULL OR status = 'active')
  )
);

-- 7. Recargar caché de esquema de PostgREST inmediatamente
NOTIFY pgrst, 'reload schema';
