import Image from 'next/image';
import { Users, Trophy, ExternalLink, Code2 } from 'lucide-react';
import type { Profile, Project } from '@/lib/supabase-types';

import { cloudinaryUrl, getAvatarUrl } from '@/lib/utils';
import Link from 'next/link';

interface TeamPortfolioProps {
  name: string;
  /** Members who chose to be listed publicly. */
  members: Pick<Profile, 'id' | 'bh_id' | 'full_name' | 'avatar_url'>[];
  memberCount: number;
  projects: Pick<Project, 'id' | 'title' | 'description' | 'cover_image' | 'tech_stack'>[];
}

export default function TeamPortfolio({ name, members, memberCount, projects }: TeamPortfolioProps) {
  const unlisted = memberCount - members.length;
  return (
    <div className="space-y-12">
      {/* Team Header */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-8 p-8 rounded-xl bg-surface-hover border border-border">
        <div className="min-w-0 max-w-full">
          <div className="flex items-center gap-3 justify-center md:justify-start">
            <div className="p-3 rounded-lg bg-primary-red/10 text-primary-red">
              <Users className="w-8 h-8" />
            </div>
            <h1 className="min-w-0 break-words text-3xl md:text-6xl font-black tracking-tight font-heading">
              {name}
            </h1>
          </div>
        </div>
        
        <div className="flex gap-4">
          <div className="text-center px-6 py-3 rounded-lg bg-surface-hover border border-border">
            <p className="text-2xl font-bold">{memberCount}</p>
            <p className="text-[10px] font-mono text-secondary uppercase tracking-widest">Members</p>
          </div>
          <div className="text-center px-6 py-3 rounded-lg bg-surface-hover border border-border">
            <p className="text-2xl font-bold">{projects.length}</p>
            <p className="text-[10px] font-mono text-secondary uppercase tracking-widest">Projects</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Team Members */}
        <div className="space-y-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-primary-red" /> The Squad
          </h2>
          <div className="space-y-4">
            {members.map(member => (
              <Link prefetch={false} 
                key={member.id} 
                href={`/p/${member.bh_id}`}
                className="flex items-center gap-4 p-4 rounded-lg bg-surface-hover border border-border hover:bg-surface-hover transition-all group"
              >
                <div className="relative w-10 h-10 rounded-full overflow-hidden ring-2 ring-white/10 group-hover:ring-bh-red-500/50 transition-all">
                  <Image 
                    src={getAvatarUrl(member.avatar_url, member.full_name)}
                    alt={member.full_name ?? 'Team member'}
                    fill
                    className="object-cover"
                    unoptimized={!member.avatar_url}
                  />
                </div>
                <div>
                  <p className="font-bold text-sm group-hover:text-primary-red transition-colors">{member.full_name}</p>
                  <p className="text-[10px] font-mono text-secondary">{member.bh_id}</p>
                </div>
              </Link>
            ))}
            {unlisted > 0 && (
              <p className="text-sm text-secondary">
                {unlisted === 1 ? '1 member keeps' : `${unlisted} members keep`} their profile private.
              </p>
            )}
            {memberCount === 0 && <p className="text-sm text-secondary">Nobody has joined this team yet.</p>}
          </div>
        </div>

        {/* Team Projects */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary-red" /> Project Portfolio
          </h2>
          {projects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {projects.map(project => (
                <div key={project.id} className="bh-card p-6 space-y-4 hover:border-primary-red/50 transition-all">
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-surface-hover border border-border">
                    {project.cover_image ? (
                      <Image loading="lazy" src={cloudinaryUrl(project.cover_image, 600)} alt={project.title} fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-primary/10">
                        <Code2 className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">{project.title}</h3>
                    <p className="text-sm text-secondary line-clamp-2 mt-2">{project.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-4">
                    <div className="flex flex-wrap gap-2">
                      {project.tech_stack?.slice(0, 2).map(tech => (
                        <span key={tech} className="px-2 py-0.5 rounded-md bg-surface-hover border border-border text-[10px] font-medium text-secondary">
                          {tech}
                        </span>
                      ))}
                    </div>
                    <Link prefetch={false} 
                      href={`/projects/${project.id}`}
                      aria-label={`Open ${project.title}`}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-bh-red-action text-white hover:bg-deep-red transition-all"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-surface-hover rounded-xl border border-border">
              <Code2 className="w-12 h-12 text-primary/10 mx-auto mb-4" />
              <p className="text-secondary">This team hasn&apos;t submitted any projects yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
