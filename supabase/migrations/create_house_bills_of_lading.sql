-- =============================================================================
-- CREACIÓN DE TABLA: house_bills_of_lading (Conocimientos de Embarque HBL)
-- Basado fielmente en:
--   - src/types/bl.ts
--   - src/services/blService.ts
--   - src/pages/BlCreatePage.tsx & BlListPage.tsx
--   - src/templates/blPdfTemplate.ts
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Crear tabla house_bills_of_lading
CREATE TABLE IF NOT EXISTS public.house_bills_of_lading (
  -- Identificador principal (acepta UUID o strings 'bl-timestamp' del frontend)
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  bl_number text NOT NULL UNIQUE,
  full_bl_number text,
  do_number text,
  booking_number text,
  date_of_issue text,

  -- Ciclo de vida operativo vs estado lógico de auditoría (Regla #3)
  estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'emitido', 'anulado')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),

  -- 1. Shipper (Embarcador / Exportador)
  shipper_name text NOT NULL,
  shipper_nit text,
  shipper_address text,
  shipper_zip text,
  shipper_city_country text,

  -- 2. Consignee (Consignatario)
  consignee_name text NOT NULL,
  consignee_tax_id text,
  consignee_address text,
  consignee_city_country text,
  consignee_email text,

  -- 3. Notify Party (Parte a notificar)
  notify_name text,
  notify_tax_id text,
  notify_address text,
  notify_city_country text,
  notify_email text,

  -- 4. Forwarding Agent (Agente Transitario / Ingelox)
  agent_name text DEFAULT 'INGELOX S.A.S.',
  agent_nit text DEFAULT '900.526.917-1',
  agent_address text DEFAULT 'CARRERA 61 No. 100 - 78, BOGOTA, COLOMBIA',
  agent_phone text DEFAULT '(601) 4650855',

  -- 5. Routing & Vessel (Ruta Marítima y Buque)
  place_of_receipt text,
  port_of_loading text,
  port_of_discharge text NOT NULL,
  place_of_delivery text,
  ocean_vessel text NOT NULL,
  voyage_number text,

  -- 6. Freight Conditions & Release (Condiciones de Flete y Entrega)
  freight_payment text NOT NULL DEFAULT 'PREPAID' CHECK (freight_payment IN ('PREPAID', 'COLLECT')),
  release_type text NOT NULL DEFAULT 'TELEX RELEASE' CHECK (release_type IN ('TELEX RELEASE', 'ORIGINAL', 'EXPRESS RELEASE', 'SEA WAYBILL')),
  num_originals integer NOT NULL DEFAULT 0,
  freight_amount numeric(14,2),
  freight_currency text DEFAULT 'USD',

  -- 7. Containers & Seals (Contenedores, precintos, tipo y bultos)
  containers jsonb NOT NULL DEFAULT '[]'::jsonb,

  -- 8. Cargo Description & Measures (Marcas, descripción y pesos)
  marks_and_numbers text DEFAULT 'N/M',
  description_of_goods text NOT NULL,
  hs_code text,
  gross_weight_kg numeric(12,2) DEFAULT 0,
  measurement_cbm numeric(12,3) DEFAULT 0,

  -- 9. Shipping on board & Header notice (Sellos y avisos del conocimiento)
  shipped_on_board_date text,
  header_notice text,

  -- Auditoría
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

-- 2. Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_house_bls_bl_number ON public.house_bills_of_lading(bl_number);
CREATE INDEX IF NOT EXISTS idx_house_bls_do_number ON public.house_bills_of_lading(do_number);
CREATE INDEX IF NOT EXISTS idx_house_bls_booking_number ON public.house_bills_of_lading(booking_number);
CREATE INDEX IF NOT EXISTS idx_house_bls_status ON public.house_bills_of_lading(status);
CREATE INDEX IF NOT EXISTS idx_house_bls_estado ON public.house_bills_of_lading(estado);
CREATE INDEX IF NOT EXISTS idx_house_bls_created_at ON public.house_bills_of_lading(created_at DESC);

-- 3. Vista de conveniencia opcional (alias bills_of_lading)
CREATE OR REPLACE VIEW public.bills_of_lading AS 
SELECT * FROM public.house_bills_of_lading;

-- 4. Trigger inteligente de auditoría y compatibilidad de estado
CREATE OR REPLACE FUNCTION public.handle_bl_status_and_audit()
RETURNS TRIGGER AS $$
BEGIN
  -- Si el payload envió el estado de ciclo de vida ('borrador', 'emitido', 'anulado') en la columna status
  IF NEW.status IN ('borrador', 'emitido', 'anulado') THEN
    NEW.estado := NEW.status;
    NEW.status := 'active';
  END IF;

  -- Asegurar que status solo sea 'active' o 'inactive' (Regla #3)
  IF NEW.status IS NULL OR NEW.status NOT IN ('active', 'inactive') THEN
    NEW.status := 'active';
  END IF;

  -- Timestamp y usuario de auditoría
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL THEN
    NEW.updated_by := auth.uid();
    IF TG_OP = 'INSERT' AND NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_house_bls_audit ON public.house_bills_of_lading;
CREATE TRIGGER trg_house_bls_audit
BEFORE INSERT OR UPDATE ON public.house_bills_of_lading
FOR EACH ROW EXECUTE FUNCTION public.handle_bl_status_and_audit();

-- 5. Habilitar Seguridad RLS
ALTER TABLE public.house_bills_of_lading ENABLE ROW LEVEL SECURITY;

-- 6. Políticas RLS (Exclusivo para operadores internos activos de Ingelox)
DROP POLICY IF EXISTS "Operadores internos gestionan BLs" ON public.house_bills_of_lading;
CREATE POLICY "Operadores internos gestionan BLs"
ON public.house_bills_of_lading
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
