// CORS para las Edge Functions que llama el navegador (supabase.functions.invoke).
// Las que disparan un webhook de base o un cron no lo necesitan.
//
// El origen es '*' porque la sesión viaja en el header Authorization y no en cookies:
// otro sitio no puede usar la sesión del usuario. CORS no reemplaza la autenticación;
// cada función tiene que validar el JWT.
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
