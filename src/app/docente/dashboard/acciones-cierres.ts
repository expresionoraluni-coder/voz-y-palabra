"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { esUuid } from "@/lib/validar-entrega";

const TAMANO_LOTE = 150;

type Resultado = { ok: true; borradas: number } | { ok: false; error: string };

export async function borrarCierresDeMisGrupos(unidadId: string): Promise<Resultado> {
  if (!esUuid(unidadId)) return { ok: false, error: "Selecciona una unidad válida." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous || !user.email_confirmed_at) {
    return { ok: false, error: "Entra con tu cuenta docente para borrar los cierres." };
  }

  const admin = createAdminClient();
  const [docente, unidad] = await Promise.all([
    supabase.from("docentes").select("id").eq("id", user.id).maybeSingle(),
    admin.from("unidades").select("id").eq("id", unidadId).maybeSingle(),
  ]);
  if (docente.error || !docente.data) {
    return { ok: false, error: "No pudimos validar tu perfil docente." };
  }
  if (unidad.error || !unidad.data) {
    return { ok: false, error: "No pudimos comprobar la unidad seleccionada." };
  }

  // Capturamos primero los IDs autorizados para no borrar cierres nuevos que
  // se guarden mientras se procesan los lotes.
  const lotes: string[][] = [];
  const hasta = new Date().toISOString();
  let cursor: string | undefined;
  for (;;) {
    const consulta = admin.from("reflexiones")
      .select("id, estudiantes!inner(grupos!inner(docente_id))")
      .eq("estudiantes.grupos.docente_id", user.id)
      .eq("unidad_id", unidadId)
      .eq("momento", "cierre")
      .is("actividad_id", null)
      .lte("created_at", hasta)
      .order("id")
      .limit(TAMANO_LOTE);
    if (cursor) consulta.gt("id", cursor);
    const { data, error } = await consulta;
    if (error) return { ok: false, error: "No pudimos consultar los cierres de tus grupos." };
    if (!data.length) break;
    lotes.push(data.map(({ id }) => id));
    if (data.length < TAMANO_LOTE) break;
    cursor = data.at(-1)!.id;
  }

  let borradas = 0;
  for (const ids of lotes) {
    const { error, count } = await admin.from("reflexiones")
      .delete({ count: "exact" })
      .in("id", ids)
      .eq("unidad_id", unidadId)
      .eq("momento", "cierre")
      .is("actividad_id", null);
    if (error || count === null) {
      actualizarPaginasDeCierre();
      return {
        ok: false,
        error: `El borrado se interrumpió. Se confirmó el borrado de ${borradas} cierre(s). Vuelve a intentarlo para borrar los pendientes.`,
      };
    }
    borradas += count;
  }

  if (borradas > 0) actualizarPaginasDeCierre();
  return { ok: true, borradas };
}

function actualizarPaginasDeCierre() {
  revalidatePath("/docente/grupos/[id]", "page");
  revalidatePath("/estudiante/inicio");
  revalidatePath("/estudiante/unidad/[id]", "page");
  revalidatePath("/estudiante/unidad/[id]/cierre", "page");
  revalidatePath("/estudiante/actividad/[id]", "page");
}
