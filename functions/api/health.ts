import {
  getAdminClientFromEnv,
  jsonResponse,
  type PagesContext,
} from './_supabaseAdmin';

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const configured = Boolean(getAdminClientFromEnv(context.env));
  return jsonResponse({
    ok: true,
    adminApiConfigured: configured,
  });
}
