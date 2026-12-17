import React from 'react';
import { FileManager } from '../../components/ui';
import type { Project } from './api';

export function ProjectFiles({ project }: { project: Project }) {
    return <FileManager objectType="Project" objectId={project.id} writable={!project.archived_at && project.access.update} />;
}
