/**
 * Diccionario centralizado de textos y cadenas de UI para Ingelox ERP.
 * Tipado estricto inferido directamente desde strings.json.
 */
import stringsJson from './strings.json';

export type AppStrings = typeof stringsJson;
export const STRINGS: AppStrings = stringsJson;
export default STRINGS;
