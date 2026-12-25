// Plain server module, not "use server": nothing here is callable from the browser.
import { logger } from "@/lib/logger"
import { createServiceClient } from "@/utils/supabase";


export async function getProjectDetails(id: string) {
  const supabase = createServiceClient();

  const { data: project, error } = await supabase
    .from('projects')
    .select(`
      *,
      profiles (
        id,
        full_name,
        avatar_url,
        bh_id
      ),
      teams (
        id,
        name,
        members (
          profiles (
            id,
            full_name,
            avatar_url,
            bh_id
          )
        )
      ),
      events (
        title,
        slug
      ),
      project_likes(count)
    `)
    .eq('id', id)
    .single();

  if (error || !project) {
    logger.error("Error fetching project details:", error);
    return null;
  }

  return project;
}
